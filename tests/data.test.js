import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { configuration } from '../js/config.js';
import { creerDepot } from '../js/data.js';

// Ports ajustables pour tester à côté d'émulateurs déjà ouverts.
const ports = {
  portAuth: Number(process.env.PORT_AUTH ?? 9099),
  portFirestore: Number(process.env.PORT_FIRESTORE ?? 8080),
};
const AUTH = `http://127.0.0.1:${ports.portAuth}`;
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
  const d = creerDepot({ ...config, ...ports, nom, ...options });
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

const tousLesCadeaux = async () => (await admin.lireUtilisations()).cadeaux;

const cadeau = (o = {}) => ({
  evenementId: 'noel', libelle: 'Lego', prixCentimes: 4500, imageUrl: null, payeurId: 'commun',
  beneficiaires: ['leo'], donateurs: ['rosa'], parts: null, ...o,
});

before(async () => {
  await fetch(`${AUTH}/emulator/v1/projects/demo-cadeaux/accounts`, { method: 'DELETE' });
  env = await initializeTestEnvironment({
    projectId: 'demo-cadeaux',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.clearFirestore();

  const app = initializeApp(config.firebase, 'creation');
  const auth = getAuth(app);
  connectAuthEmulator(auth, AUTH, { disableWarnings: true });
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

test('membres et événements se partagent ; citer un membre ne le marque pas', async () => {
  for (const [id, prenom] of [['leo', 'Léo'], ['sacha', 'Sacha'], ['rosa', 'Rosa']]) {
    await admin.enregistrerMembre(id, { prenom });
  }
  await admin.enregistrerEvenement('noel', { nom: 'Noël', date: null, beneficiaires: ['leo'], donateurs: ['rosa', 'sacha'] });
  await lecteur.enregistrerCadeau('marque', cadeau());
  await lecteur.enregistrerMembre('rosa', { prenom: 'Rosy' });
  const membres = await attendre((cb, ko) => admin.observerMembres(cb, ko), (l) => l.some((m) => m.prenom === 'Rosy'));
  assert.ok(membres.every((m) => !('reference' in m)));
  assert.ok(!membres.some((m) => m.id === 'commun'));
  const roles = await attendre((cb, ko) => lecteur.observerRoles(cb, ko), (l) => l.length === 2);
  assert.deepEqual(roles.map((r) => r.membreId).sort(), ['alix', 'sacha']);
  await lecteur.supprimerCadeau('marque');
});

const voit = (d, evenement, attendus) => attendre(
  (cb, ko) => d.observerCadeaux(cb, ko),
  (l) => l.filter((c) => c.evenementId === evenement).map((c) => c.id).sort().join() === attendus);

test('les deux parents voient les mêmes cadeaux, événement par événement', async () => {
  await admin.enregistrerCadeau('un', cadeau());
  await lecteur.enregistrerCadeau('deux', cadeau({ libelle: 'Vélo' }));
  await admin.enregistrerCadeau('ailleurs', cadeau({ evenementId: 'anniv' }));
  await voit(admin, 'noel', 'deux,un');
  await voit(lecteur, 'noel', 'deux,un');
});

test('d’anciens documents sans listes sont lus avec des listes vides', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'evenements/vieux'), { nom: 'Vieux', date: null, donateurs: ['rosa'] });
    await setDoc(doc(ctx.firestore(), 'cadeaux/vieux'), { evenementId: 'vieux', libelle: 'x', beneficiaireId: 'leo' });
  });
  const evs = await attendre((cb, ko) => admin.observerEvenements(cb, ko), (l) => l.some((e) => e.id === 'vieux'));
  assert.deepEqual(evs.find((e) => e.id === 'vieux').beneficiaires, []);
  const tous = await attendre((cb, ko) => admin.observerCadeaux(cb, ko), (l) => l.some((c) => c.id === 'vieux'));
  const vieux = tous.find((c) => c.id === 'vieux');
  assert.deepEqual([vieux.beneficiaires, vieux.donateurs], [[], []]);
  await admin.supprimerEvenement('vieux');
});

test('enregistrer deux fois avec le même id ne crée qu’un document', async () => {
  const id = admin.nouvelId('cadeaux');
  await Promise.all([admin.enregistrerCadeau(id, cadeau()), admin.enregistrerCadeau(id, cadeau())]);
  assert.equal((await tousLesCadeaux()).filter((c) => c.id === id).length, 1);
  const paiement = { evenementId: 'noel', deId: 'rosa', aId: 'commun', montantCentimes: 100, lignes: [{ cadeauId: 'velo', montantCentimes: 100 }] };
  const idR = admin.nouvelId('reglements');
  await Promise.all([admin.enregistrerReglement(idR, paiement), admin.enregistrerReglement(idR, paiement)]);
  const { reglements } = await admin.lireUtilisations();
  assert.equal(reglements.filter((r) => r.id === idR).length, 1);
  assert.match(reglements[0].date, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(reglements[0].lignes, paiement.lignes);
});

test('hors ligne, l’écriture est refusée et rien n’est créé', async () => {
  const avant = (await tousLesCadeaux()).length;
  await assert.rejects(horsLigne.enregistrerCadeau('hl', cadeau()), /Pas de connexion/);
  await assert.rejects(horsLigne.supprimerCadeau('un'), /Pas de connexion/);
  await assert.rejects(horsLigne.supprimerEvenement('noel'), /Pas de connexion/);
  assert.equal((await tousLesCadeaux()).length, avant);
});

test('supprimer un événement efface ses cadeaux et remboursements, pas les autres', async () => {
  const r = (evenementId) => ({ evenementId, deId: 'rosa', aId: 'sacha', montantCentimes: 500 });
  await admin.enregistrerReglement('ici', r('noel'));
  await admin.enregistrerReglement('labas', r('anniv'));
  await admin.supprimerEvenement('noel');
  const { cadeaux, reglements } = await admin.lireUtilisations();
  assert.deepEqual(cadeaux.map((c) => c.id), ['ailleurs']);
  assert.deepEqual(reglements.map((x) => x.id), ['labas']);
});

test('supprimer un membre, un cadeau et un règlement', async () => {
  await admin.supprimerCadeau('ailleurs');
  await admin.supprimerReglement('labas');
  await admin.supprimerMembre('leo');
  assert.deepEqual(await admin.lireUtilisations(), { idees: [], cadeaux: [], reglements: [] });
  await attendre((cb, ko) => admin.observerMembres(cb, ko), (l) => !l.some((m) => m.id === 'leo'));
});

test('photo : ajoutée, conservée, puis retirée', async () => {
  const photo = 'data:image/jpeg;base64,AAAA';
  const lu = (condition) => attendre((cb, ko) => lecteur.observerMembres(cb, ko),
    (l) => condition(l.find((m) => m.id === 'pia') ?? {}));
  await admin.enregistrerMembre('pia', { prenom: 'Pia', photo });
  await lu((m) => m.photo === photo);
  await admin.enregistrerMembre('pia', { prenom: 'Pio' });
  await lu((m) => m.prenom === 'Pio' && m.photo === photo);
  await admin.enregistrerMembre('pia', { prenom: 'Pio', photo: null });
  await lu((m) => m.prenom === 'Pio' && !('photo' in m));
  await admin.supprimerMembre('pia');
});

test('idée : partagée entre parents, « ideeId » suit le cadeau', async () => {
  await admin.enregistrerMembre('tom', { prenom: 'Tom' });
  await admin.enregistrerIdee('i1', { membreId: 'tom', libelle: 'Puzzle', prixCentimes: 1200, imageUrl: null, payeurId: null });
  const [idee] = await attendre((cb, ko) => lecteur.observerIdees(cb, ko), (l) => l.length === 1);
  assert.deepEqual(idee, { id: 'i1', membreId: 'tom', libelle: 'Puzzle', prixCentimes: 1200, imageUrl: null });
  const membres = await attendre((cb, ko) => admin.observerMembres(cb, ko), (l) => l.some((m) => m.id === 'tom'));
  assert.ok(membres);
  assert.equal((await admin.lireUtilisations()).idees.length, 1);
  await admin.enregistrerCadeau('avec', cadeau({ ideeId: 'i1' }));
  await admin.enregistrerCadeau('sans', cadeau());
  const lus = (await admin.lireUtilisations()).cadeaux;
  assert.equal(lus.find((c) => c.id === 'avec').ideeId, 'i1');
  assert.ok(!('ideeId' in lus.find((c) => c.id === 'sans')));
  await admin.enregistrerIdee('i2', { membreId: 'tom', libelle: 'Jeu', prixCentimes: 900, imageUrl: null, payeurId: 'commun' });
  assert.equal((await admin.lireUtilisations()).idees.find((i) => i.id === 'i2').payeurId, 'commun');
  await admin.supprimerIdee('i2');
  await admin.enregistrerIdee('i3', { membreId: '', libelle: 'Atlas', prixCentimes: 900, imageUrl: null, payeurId: 'commun' });
  assert.equal((await admin.lireUtilisations()).idees.find((i) => i.id === 'i3').membreId, null);
  await admin.supprimerIdee('i3');
  await admin.supprimerCadeau('avec');
  await admin.supprimerCadeau('sans');
  await admin.supprimerIdee('i1');
  await admin.supprimerMembre('tom');
});

test('libellé d’une idée : suit dans les cadeaux issus de l’idée ; parts remboursées cochées, sans recréer un cadeau', async () => {
  const idee = { membreId: 'tom', libelle: 'Puzzle', prixCentimes: 1200, imageUrl: null, payeurId: null };
  await admin.enregistrerIdee('i1', idee);
  await admin.enregistrerCadeau('issu', cadeau({ ideeId: 'i1', libelle: 'Puzzle' }));
  await admin.enregistrerCadeau('autre', cadeau({ libelle: 'Lego' }));
  await admin.enregistrerIdee('i1', { ...idee, libelle: 'Puzzle 1000 pièces' }, ['issu']);
  const lus = (await admin.lireUtilisations()).cadeaux;
  assert.equal(lus.find((c) => c.id === 'issu').libelle, 'Puzzle 1000 pièces');
  assert.equal(lus.find((c) => c.id === 'autre').libelle, 'Lego');

  await admin.marquerRembourses([{ cadeauId: 'issu', membreId: 'rosa', rembourse: true }]);
  const coche = (await admin.lireUtilisations()).cadeaux.find((c) => c.id === 'issu');
  assert.match(coche.rembourses.rosa, /^\d{4}-\d\d-\d\dT/);
  await admin.enregistrerCadeau('issu', { ...coche, libelle: 'Puzzle' });
  assert.ok((await admin.lireUtilisations()).cadeaux.find((c) => c.id === 'issu').rembourses.rosa);
  await admin.marquerRembourses([{ cadeauId: 'issu', membreId: 'rosa', rembourse: false }]);
  assert.deepEqual((await admin.lireUtilisations()).cadeaux.find((c) => c.id === 'issu').rembourses ?? {}, {});

  await admin.supprimerCadeau('issu');
  await assert.rejects(admin.marquerRembourses([{ cadeauId: 'issu', membreId: 'rosa', rembourse: true }]));
  assert.ok(!(await admin.lireUtilisations()).cadeaux.some((c) => c.id === 'issu'));
  await admin.supprimerCadeau('autre');
  await admin.supprimerIdee('i1');
});

test('serveur injoignable : ni écriture silencieuse, ni liste prétendue vide', async () => {
  const loin = depot('injoignable', { portFirestore: 8089, delaiEcriture: 500 });
  const indisponible = (e) => e.code === 'unavailable';
  await assert.rejects(loin.enregistrerCadeau('x', cadeau()), /Pas de connexion/);
  await assert.rejects(loin.supprimerCadeau('x'), /Pas de connexion/);
  await assert.rejects(loin.lireUtilisations(), indisponible);
  await assert.rejects(loin.supprimerEvenement('noel'), indisponible);
  const recus = [];
  const arret = loin.observerCadeaux((l) => recus.push(l), () => {});
  await new Promise((r) => setTimeout(r, 1500));
  arret();
  assert.deepEqual(recus, []);
});
