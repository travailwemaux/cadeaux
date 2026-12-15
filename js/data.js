// Tout l'accès à Firebase : connexion, lectures en direct, écritures.
import { initializeApp, deleteApp } from 'firebase/app';
import {
  getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut, onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, terminate, collection, doc, getDoc,
  getDocsFromServer, setDoc, deleteDoc, deleteField, writeBatch, query, where, onSnapshot,
} from 'firebase/firestore';

const avecId = (document) => ({ id: document.id, ...document.data() });
// D'anciens documents peuvent ne pas avoir ces listes : ils ne doivent pas bloquer l'écran.
const avecListes = (x) => ({ ...x, beneficiaires: x.beneficiaires ?? [], donateurs: x.donateurs ?? [] });

export function creerDepot({
  firebase, emulateurs, enLigne = () => true, nom, portFirestore = 8080, portAuth = 9099, delaiEcriture = 10000,
}) {
  const app = initializeApp(firebase, nom);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (emulateurs) {
    connectAuthEmulator(auth, `http://127.0.0.1:${portAuth}`, { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', portFirestore);
  }

  // Sans serveur, Firestore rend d'abord une liste vide tirée du cache : on ne l'affiche pas,
  // sinon l'écran annoncerait « Tout est réglé » à tort.
  const observer = (requete, rappel, surErreur, adapter = (x) => x) => {
    let precedent = null;
    return onSnapshot(requete, { includeMetadataChanges: true }, (resultat) => {
      if (resultat.metadata.fromCache && resultat.empty) return;
      const liste = resultat.docs.map(avecId).map(adapter);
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

  const de = (nomCollection, evenementId) =>
    query(collection(db, nomCollection), where('evenementId', '==', evenementId));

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
    observerEvenements: (rappel, surErreur) => observer(collection(db, 'evenements'), rappel, surErreur, avecListes),
    observerRoles: (rappel, surErreur) => observer(collection(db, 'roles'), rappel, surErreur),
    observerIdees: (rappel, surErreur) => observer(collection(db, 'idees'), rappel, surErreur),
    observerCadeaux: (rappel, surErreur) => observer(collection(db, 'cadeaux'), rappel, surErreur, avecListes),
    observerReglements: (evenementId, rappel, surErreur) =>
      observer(de('reglements', evenementId), rappel, surErreur),

    nouvelId: (nomCollection) => doc(collection(db, nomCollection)).id,

    // « merge » : corriger un prénom ne doit pas effacer la photo.
    // « photo » absente : inchangée ; null : retirée.
    async enregistrerMembre(id, { prenom, photo }) {
      exigerReseau();
      const donnees = { prenom };
      if (photo !== undefined) donnees.photo = photo ?? deleteField();
      await borner(setDoc(doc(db, 'membres', id), donnees, { merge: true }));
    },
    enregistrerEvenement: (id, { nom: titre, date, beneficiaires, donateurs }) =>
      enregistrer('evenements', id, { nom: titre, date, beneficiaires, donateurs }),

    // « cadeauxIds » : les cadeaux issus de l'idée, dont le libellé suit celui de l'idée.
    async enregistrerIdee(id, { membreId, libelle, prixCentimes, imageUrl, payeurId }, cadeauxIds = []) {
      const donnees = { membreId: membreId || null, libelle, prixCentimes, imageUrl };
      if (payeurId) donnees.payeurId = payeurId;
      if (!cadeauxIds.length) return enregistrer('idees', id, donnees);
      exigerReseau();
      const lot = writeBatch(db);
      lot.set(doc(db, 'idees', id), donnees);
      cadeauxIds.forEach((cadeauId) => lot.update(doc(db, 'cadeaux', cadeauId), { libelle }));
      await borner(lot.commit());
    },
    enregistrerCadeau(id, cadeau) {
      const { evenementId, libelle, prixCentimes, imageUrl, payeurId, beneficiaires, donateurs, parts, ideeId, rembourses } = cadeau;
      const donnees = { evenementId, libelle, prixCentimes, imageUrl, payeurId, beneficiaires, donateurs, parts };
      if (ideeId) donnees.ideeId = ideeId;
      if (rembourses && Object.keys(rembourses).length) donnees.rembourses = rembourses;
      return enregistrer('cadeaux', id, donnees);
    },
    // Coche ou décoche des parts remboursées : [{ cadeauId, membreId, rembourse }].
    // « update » : un cadeau supprimé entre-temps n'est pas recréé.
    async marquerRembourses(changements) {
      exigerReseau();
      const lot = writeBatch(db);
      const date = new Date().toISOString();
      for (const { cadeauId, membreId, rembourse } of changements) {
        lot.update(doc(db, 'cadeaux', cadeauId), { [`rembourses.${membreId}`]: rembourse ? date : deleteField() });
      }
      await borner(lot.commit());
    },
    enregistrerReglement: (id, { evenementId, deId, aId, montantCentimes, lignes = [] }) =>
      enregistrer('reglements', id, { evenementId, deId, aId, montantCentimes, lignes, date: new Date().toISOString() }),

    supprimerMembre: (id) => supprimer('membres', id),
    supprimerCadeau: (id) => supprimer('cadeaux', id),
    supprimerIdee: (id) => supprimer('idees', id),
    supprimerReglement: (id) => supprimer('reglements', id),

    async supprimerEvenement(id) {
      exigerReseau();
      const lot = writeBatch(db);
      for (const nomCollection of ['cadeaux', 'reglements']) {
        (await lire(de(nomCollection, id))).forEach((d) => lot.delete(d.ref));
      }
      lot.delete(doc(db, 'evenements', id));
      await borner(lot.commit());
    },

    async lireUtilisations() {
      const [idees, cadeaux, reglements] = await Promise.all(
        ['idees', 'cadeaux', 'reglements'].map((nomCollection) => lire(collection(db, nomCollection))));
      return {
        idees: idees.docs.map(avecId),
        cadeaux: cadeaux.docs.map(avecId).map(avecListes),
        reglements: reglements.docs.map(avecId),
      };
    },

    async fermer() {
      await terminate(db);
      await deleteApp(app);
    },
  };
}
