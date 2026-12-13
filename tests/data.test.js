import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { configuration } from '../js/config.js';
import { creerDepot } from '../js/data.js';

const config = configuration('localhost');
const MDP = 'essai-1234';
const depots = [];
let env;
let admin;
let lecteur;
let horsLigne;
let sessionAdmin;
let sessionLecteur;

const depot = (nom, options = {}) => {
  const d = creerDepot({ ...config, nom, ...options });
  depots.push(d);
  return d;
};

// Attend la première valeur d'un observateur qui remplit la condition.
function attendre(observer, condition = () => true) {
  return new Promise((resoudre, rejeter) => {
    let arret;
    let fini = false;
    const terminer = (fn, valeur) => {
      if (fini) return;
      fini = true;
      clearTimeout(minuterie);
      queueMicrotask(() => arret?.());
      fn(valeur);
    };
    const minuterie = setTimeout(() => terminer(rejeter, new Error('délai dépassé')), 8000);
    arret = observer((v) => { if (condition(v)) terminer(resoudre, v); }, (e) => terminer(rejeter, e));
  });
}

const connecter = async (d, email) => {
  const session = attendre((cb) => d.observerSession(cb), (s) => s !== null);
  await d.connecter(email, MDP);
  return session;
};

const tousLesCadeaux = async () => (await admin.lireUtilisations(sessionAdmin)).cadeaux;
const COMPTES = ['alix', 'sacha'];

const cadeau = (o = {}) => ({
  evenementId: 'noel', libelle: 'Lego', beneficiaireId: 'noe', prixCentimes: 4500,
  imageUrl: null, acheteurId: 'sacha', rembourseurs: ['alix'], ...o,
});

before(async () => {
  await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-cadeaux/accounts', { method: 'DELETE' });
  env = await initializeTestEnvironment({
    projectId: 'demo-cadeaux',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.clearFirestore();

  const app = initializeApp(config.firebase, 'creation');
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const uid = async (email) => (await createUserWithEmailAndPassword(auth, email, MDP)).user.uid;
  const roles = {
    [await uid('admin@test.local')]: { role: 'admin', membreId: 'sacha' },
    [await uid('lecteur@test.local')]: { role: 'admin', membreId: 'alix' },
  };
  await uid('sansrole@test.local');
  await deleteApp(app);
  await env.withSecurityRulesDisabled(async (ctx) => {
    for (const [id, role] of Object.entries(roles)) await setDoc(doc(ctx.firestore(), 'roles', id), role);
  });

  admin = depot('admin');
  lecteur = depot('lecteur');
  horsLigne = depot('hors-ligne', { enLigne: () => false });
  sessionAdmin = await connecter(admin, 'admin@test.local');
  sessionLecteur = await connecter(lecteur, 'lecteur@test.local');
  await connecter(horsLigne, 'admin@test.local');
});

after(async () => {
  await Promise.all(depots.map((d) => d.fermer()));
  await env?.cleanup();
});

test('la session porte le rôle et le membre', async () => {
  assert.deepEqual([sessionAdmin.role, sessionAdmin.membreId], ['admin', 'sacha']);
  assert.deepEqual([sessionLecteur.role, sessionLecteur.membreId], ['admin', 'alix']);
  const autre = await connecter(depot('sans-role'), 'sansrole@test.local');
  assert.equal(autre.role, null);
});

test('un mauvais mot de passe est rejeté', async () => {
  await assert.rejects(depot('mauvais').connecter('admin@test.local', 'faux-mot-de-passe'), /auth\//);
});

test('membres et événements se partagent ; corriger un prénom garde la marque « utilisé »', async () => {
  for (const [id, prenom] of [['noe', 'Noé'], ['sacha', 'Sacha'], ['alix', 'Alix'], ['rosa', 'Rosa']]) {
    await admin.enregistrerMembre(id, { prenom });
  }
  await admin.enregistrerEvenement('noel', { nom: 'Noël', date: null, participants: ['noe', 'alix', 'sacha'] });
  await lecteur.enregistrerCadeau('marque', cadeau({ rembourseurs: ['rosa'] }), COMPTES, ['noe', 'rosa', 'sacha']);
  await lecteur.enregistrerMembre('rosa', { prenom: 'Rosy' });
  const membres = await attendre((cb, ko) => admin.observerMembres(cb, ko), (l) => l.some((m) => m.prenom === 'Rosy'));
  assert.equal(membres.find((m) => m.id === 'rosa').reference, true);
  assert.equal(membres.find((m) => m.id === 'alix').reference, undefined);
  const roles = await attendre((cb, ko) => lecteur.observerRoles(cb, ko), (l) => l.length === 2);
  assert.deepEqual(roles.map((r) => r.membreId).sort(), COMPTES);
  await lecteur.supprimerCadeau('marque');
});

const voit = (d, session, evenement, attendus) => attendre(
  (cb, ko) => d.observerCadeaux(session, evenement, cb, ko),
  (l) => l.map((c) => c.id).sort().join() === attendus);

test('chacun voit les cadeaux de l’autre, jamais les siens', async () => {
  await lecteur.enregistrerCadeau('pourSacha', cadeau({ beneficiaireId: 'sacha', acheteurId: 'alix', rembourseurs: [] }), COMPTES);
  await admin.enregistrerCadeau('pourAlix', cadeau({ beneficiaireId: 'alix', rembourseurs: [] }), COMPTES);
  await admin.enregistrerCadeau('commun', cadeau({ rembourseurs: [] }), COMPTES);
  await voit(admin, sessionAdmin, 'noel', 'commun,pourAlix');
  await voit(lecteur, sessionLecteur, 'noel', 'commun,pourSacha');
  // Un cadeau réattribué disparaît chez son nouveau bénéficiaire.
  await admin.enregistrerCadeau('commun', cadeau({ beneficiaireId: 'alix', rembourseurs: [] }), COMPTES);
  await voit(lecteur, sessionLecteur, 'noel', 'pourSacha');
});

test('enregistrer deux fois avec le même id ne crée qu’un document', async () => {
  const id = admin.nouvelId('cadeaux');
  await Promise.all([admin.enregistrerCadeau(id, cadeau(), COMPTES), admin.enregistrerCadeau(id, cadeau(), COMPTES)]);
  assert.equal((await tousLesCadeaux()).filter((c) => c.id === id).length, 1);
  const paiement = { evenementId: 'noel', deId: 'alix', aId: 'sacha', montantCentimes: 100 };
  const idR = admin.nouvelId('reglements');
  await Promise.all([admin.enregistrerReglement(idR, paiement), admin.enregistrerReglement(idR, paiement)]);
  const { reglements } = await admin.lireUtilisations(sessionAdmin);
  assert.equal(reglements.filter((r) => r.id === idR).length, 1);
});

test('hors ligne, l’écriture est refusée et rien n’est créé', async () => {
  const avant = (await tousLesCadeaux()).length;
  await assert.rejects(horsLigne.enregistrerCadeau('hl', cadeau(), COMPTES), /Pas de connexion/);
  await assert.rejects(horsLigne.supprimerCadeau('pourAlix'), /Pas de connexion/);
  await assert.rejects(horsLigne.supprimerEvenement(sessionAdmin, 'noel'), /Pas de connexion/);
  assert.equal((await tousLesCadeaux()).length, avant);
});

test('chacun ne reçoit que les remboursements de l’événement qui le concernent', async () => {
  const r = (deId, aId, evenementId) => ({ evenementId, deId, aId, montantCentimes: 500 });
  await admin.enregistrerReglement('aNous', r('alix', 'sacha', 'noel'));
  await admin.enregistrerReglement('tiers', r('rosa', 'sacha', 'noel'));
  await admin.enregistrerReglement('ailleurs', r('alix', 'sacha', 'anniv'));
  const vus = await attendre(
    (cb, ko) => lecteur.observerReglements(sessionLecteur, 'noel', cb, ko),
    (l) => l.some((x) => x.id === 'aNous'));
  assert.ok(!vus.some((x) => ['tiers', 'ailleurs'].includes(x.id)));
  assert.deepEqual(vus.find((x) => x.id === 'aNous').parties, ['alix', 'sacha']);
});

test('supprimer un événement supprime ce qui est visible, sans toucher aux autres', async () => {
  await admin.enregistrerCadeau('autre', cadeau({ evenementId: 'anniv' }), COMPTES);
  await admin.supprimerEvenement(sessionAdmin, 'noel');
  const { cadeaux, reglements } = await admin.lireUtilisations(sessionAdmin);
  assert.deepEqual(cadeaux.map((c) => c.id), ['autre']);
  assert.deepEqual(reglements.map((x) => x.id), ['ailleurs']);
});

test('supprimer un membre, un cadeau et un règlement', async () => {
  await admin.supprimerCadeau('autre');
  await admin.supprimerReglement('ailleurs');
  await admin.supprimerMembre('noe');
  assert.deepEqual(await admin.lireUtilisations(sessionAdmin), { cadeaux: [], reglements: [] });
  await attendre((cb, ko) => admin.observerMembres(cb, ko), (l) => !l.some((m) => m.id === 'noe'));
});

test('un compte ajouté ou corrigé après coup reçoit les cadeaux des autres, pas les siens', async () => {
  await admin.enregistrerCadeau('tot', cadeau({ evenementId: 'paques', rembourseurs: [] }), ['sacha']);
  await admin.enregistrerCadeau('secret', cadeau({ evenementId: 'paques', beneficiaireId: 'alix', rembourseurs: [] }), ['sacha']);
  assert.equal(await admin.resynchroniserVisibilite(sessionAdmin, COMPTES), 1);
  await voit(lecteur, sessionLecteur, 'paques', 'tot');
  assert.equal(await admin.resynchroniserVisibilite(sessionAdmin, COMPTES), 0);
});

test('serveur injoignable : ni écriture silencieuse, ni liste prétendue vide', async () => {
  const loin = depot('injoignable', { portFirestore: 8089, delaiEcriture: 500 });
  const indisponible = (e) => e.code === 'unavailable';
  await assert.rejects(loin.enregistrerCadeau('x', cadeau(), COMPTES), /Pas de connexion/);
  await assert.rejects(loin.supprimerCadeau('x'), /Pas de connexion/);
  await assert.rejects(loin.lireUtilisations(sessionAdmin), indisponible);
  await assert.rejects(loin.supprimerEvenement(sessionAdmin, 'paques'), indisponible);
  await assert.rejects(loin.resynchroniserVisibilite(sessionAdmin, COMPTES), indisponible);
  const recus = [];
  const arret = loin.observerCadeaux(sessionAdmin, 'paques', (l) => recus.push(l), () => {});
  await new Promise((r) => setTimeout(r, 1500));
  arret();
  assert.deepEqual(recus, []);
});
