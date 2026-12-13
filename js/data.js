// Tout l'accès à Firebase : connexion, lectures en direct, écritures.
import { initializeApp, deleteApp } from 'firebase/app';
import {
  getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut, onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, terminate, collection, doc, getDoc,
  getDocsFromServer, setDoc, deleteDoc, writeBatch, query, where, onSnapshot,
} from 'firebase/firestore';
import { visiblePour, cadeauxMalMarques } from './domain.js';

const avecId = (document) => ({ id: document.id, ...document.data() });

export function creerDepot({
  firebase, emulateurs, enLigne = () => true, nom, portFirestore = 8080, delaiEcriture = 10000,
}) {
  const app = initializeApp(firebase, nom);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (emulateurs) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', portFirestore);
  }

  // Sans serveur, Firestore rend d'abord une liste vide tirée du cache : on ne l'affiche pas,
  // sinon l'écran annoncerait « Tout est réglé » à tort.
  const observer = (requete, rappel, surErreur) => {
    let precedent = null;
    return onSnapshot(requete, { includeMetadataChanges: true }, (resultat) => {
      if (resultat.metadata.fromCache && resultat.empty) return;
      const liste = resultat.docs.map(avecId);
      const empreinte = JSON.stringify(liste);
      if (empreinte === precedent) return;
      precedent = empreinte;
      rappel(liste);
    }, surErreur);
  };

  // Réseau faible : une écriture peut rester en attente sans fin. On le dit au bout d'un moment ;
  // réessayer est sans risque, car les identifiants sont fixés d'avance.
  const borner = (promesse) => new Promise((resoudre, rejeter) => {
    const minuterie = setTimeout(
      () => rejeter(Object.assign(new Error('Pas de connexion'), { code: 'unavailable' })), delaiEcriture);
    promesse.then(resoudre, rejeter).finally(() => clearTimeout(minuterie));
  });
  // Les contrôles avant suppression doivent lire le serveur, pas un cache vide.
  const lire = (requete) => borner(getDocsFromServer(requete));

  // Chacun ne demande que ce que les règles l'autorisent à lire : les cadeaux qui ne lui sont pas
  // destinés et les remboursements qui le concernent. L'événement est filtré ici (pas d'index composite).
  const mesCadeaux = (session) =>
    query(collection(db, 'cadeaux'), where('visiblePour', 'array-contains', session.membreId));
  const mesReglements = (session) =>
    query(collection(db, 'reglements'), where('parties', 'array-contains', session.membreId));
  const deLEvenement = (evenementId) => (liste) => liste.filter((x) => x.evenementId === evenementId);

  // Hors ligne, Firestore garderait l'écriture en attente sans rien dire.
  const exigerReseau = () => {
    if (!enLigne()) throw new Error('Pas de connexion');
  };
  const enregistrer = async (nomCollection, id, donnees) => {
    exigerReseau();
    await borner(setDoc(doc(db, nomCollection, id), donnees));
  };
  const supprimer = async (nomCollection, id) => {
    exigerReseau();
    await borner(deleteDoc(doc(db, nomCollection, id)));
  };

  return {
    connecter: (email, motDePasse) => signInWithEmailAndPassword(auth, email, motDePasse),
    deconnecter: () => signOut(auth),

    observerSession(rappel) {
      let dernier = 0;
      return onAuthStateChanged(auth, async (utilisateur) => {
        dernier += 1;
        const numero = dernier;
        if (!utilisateur) { rappel(null); return; }
        const session = { uid: utilisateur.uid, role: null, membreId: null };
        try {
          const role = await getDoc(doc(db, 'roles', utilisateur.uid));
          if (role.exists()) Object.assign(session, { role: role.data().role, membreId: role.data().membreId });
        } catch (erreur) {
          session.erreur = erreur;
        }
        if (numero === dernier) rappel(session);
      });
    },

    observerMembres: (rappel, surErreur) => observer(collection(db, 'membres'), rappel, surErreur),
    observerEvenements: (rappel, surErreur) => observer(collection(db, 'evenements'), rappel, surErreur),
    observerRoles: (rappel, surErreur) => observer(collection(db, 'roles'), rappel, surErreur),

    observerCadeaux(session, evenementId, rappel, surErreur) {
      const filtrer = deLEvenement(evenementId);
      return observer(mesCadeaux(session), (liste) => rappel(filtrer(liste)), surErreur);
    },

    observerReglements(session, evenementId, rappel, surErreur) {
      const filtrer = deLEvenement(evenementId);
      return observer(mesReglements(session), (liste) => rappel(filtrer(liste)), surErreur);
    },

    nouvelId: (nomCollection) => doc(collection(db, nomCollection)).id,

    // « merge » : corriger un prénom ne doit pas effacer la marque « reference ».
    async enregistrerMembre(id, { prenom }) {
      exigerReseau();
      await borner(setDoc(doc(db, 'membres', id), { prenom }, { merge: true }));
    },
    enregistrerEvenement: (id, { nom: titre, date, participants }) =>
      enregistrer('evenements', id, { nom: titre, date, participants }),

    // « aMarquer » : membres cités par le cadeau. On les marque, car l'autre parent ne verra
    // peut-être pas ce cadeau et ne doit pas pouvoir les supprimer.
    async enregistrerCadeau(id, donnees, comptes, aMarquer = []) {
      exigerReseau();
      const lot = writeBatch(db);
      lot.set(doc(db, 'cadeaux', id), { ...donnees, visiblePour: visiblePour(donnees, comptes) });
      aMarquer.forEach((membreId) => lot.set(doc(db, 'membres', membreId), { reference: true }, { merge: true }));
      await borner(lot.commit());
    },
    enregistrerReglement: (id, { evenementId, deId, aId, montantCentimes }) =>
      enregistrer('reglements', id, {
        evenementId, deId, aId, montantCentimes, parties: [deId, aId], date: new Date().toISOString(),
      }),

    supprimerMembre: (id) => supprimer('membres', id),
    supprimerCadeau: (id) => supprimer('cadeaux', id),
    supprimerReglement: (id) => supprimer('reglements', id),

    // Les cadeaux destinés à celui qui supprime restent en base, mais sans événement ils sont invisibles.
    async supprimerEvenement(session, id) {
      exigerReseau();
      const lot = writeBatch(db);
      for (const requete of [mesCadeaux(session), mesReglements(session)]) {
        const lies = await lire(requete);
        lies.forEach((d) => { if (d.data().evenementId === id) lot.delete(d.ref); });
      }
      lot.delete(doc(db, 'evenements', id));
      await borner(lot.commit());
    },

    // Remet la liste des comptes autorisés en accord avec les rôles actuels.
    async resynchroniserVisibilite(session, comptes) {
      exigerReseau();
      const visibles = await lire(mesCadeaux(session));
      const aCorriger = cadeauxMalMarques(visibles.docs.map(avecId), comptes);
      if (aCorriger.length) {
        const lot = writeBatch(db);
        aCorriger.forEach((c) => lot.update(doc(db, 'cadeaux', c.id), { visiblePour: c.visiblePour }));
        await borner(lot.commit());
      }
      return aCorriger.length;
    },

    async lireUtilisations(session) {
      const [cadeaux, reglements] = await Promise.all([mesCadeaux(session), mesReglements(session)].map(lire));
      return { cadeaux: cadeaux.docs.map(avecId), reglements: reglements.docs.map(avecId) };
    },

    async fermer() {
      await terminate(db);
      await deleteApp(app);
    },
  };
}
