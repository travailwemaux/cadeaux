import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { collection, doc, getDocs, setDoc, deleteDoc } from 'firebase/firestore';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-cadeaux',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const poser = (chemin, data) => setDoc(doc(db, chemin), data);
    await poser('roles/sacha', { role: 'admin', membreId: 'sacha' });
    await poser('roles/alix', { role: 'admin', membreId: 'alix' });
    await poser('roles/autre', { role: 'lecteur', membreId: 'rosa' });
    await poser('cadeaux/pourAlix', { evenementId: 'noel', beneficiaires: ['alix'] });
  });
});

after(() => env?.cleanup());

const invite = () => env.unauthenticatedContext().firestore();
const compte = (uid) => env.authenticatedContext(uid).firestore();
const DONNEES = ['membres', 'idees', 'evenements', 'cadeaux', 'reglements'];

test('sans connexion ou sans rôle « admin », rien n’est lisible ni modifiable', async () => {
  for (const db of [invite(), compte('inconnu'), compte('autre')]) {
    for (const nom of [...DONNEES, 'roles']) await assertFails(getDocs(collection(db, nom)));
    for (const nom of DONNEES) await assertFails(setDoc(doc(db, nom, 'x'), { a: 1 }));
  }
  await assertFails(setDoc(doc(compte('inconnu'), 'roles/inconnu'), { role: 'admin' }));
});

test('les deux parents lisent et écrivent tout, sauf les rôles', async () => {
  for (const uid of ['sacha', 'alix']) {
    const db = compte(uid);
    for (const nom of [...DONNEES, 'roles']) await assertSucceeds(getDocs(collection(db, nom)));
    for (const nom of DONNEES) {
      await assertSucceeds(setDoc(doc(db, nom, 'essai'), { a: 1 }));
      await assertSucceeds(deleteDoc(doc(db, nom, 'essai')));
    }
    await assertFails(setDoc(doc(db, 'roles', uid), { role: 'admin', membreId: 'noe' }));
  }
});

test('l’identifiant « commun » ne peut pas devenir un membre', async () => {
  await assertFails(setDoc(doc(compte('sacha'), 'membres/commun'), { prenom: 'Commun' }));
});
