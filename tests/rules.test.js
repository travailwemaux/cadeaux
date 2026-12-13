import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where,
} from 'firebase/firestore';

let env;

const cadeau = (beneficiaireId, visiblePour) => ({ evenementId: 'noel', beneficiaireId, visiblePour });
const paiement = (a, b) => ({ evenementId: 'noel', parties: [a, b] });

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
    await poser('membres/noe', { prenom: 'Noé' });
    await poser('evenements/noel', { nom: 'Noël', date: null, participants: ['noe'] });
    await poser('cadeaux/commun', cadeau('noe', ['alix', 'sacha']));
    await poser('cadeaux/pourAlix', cadeau('alix', ['sacha']));
    await poser('cadeaux/pourSacha', cadeau('sacha', ['alix']));
    await poser('reglements/aNous', paiement('alix', 'sacha'));
    await poser('reglements/sachaRosa', paiement('rosa', 'sacha'));
  });
});

after(() => env?.cleanup());

const invite = () => env.unauthenticatedContext().firestore();
const compte = (uid) => env.authenticatedContext(uid).firestore();
const COLLECTIONS = ['membres', 'evenements', 'cadeaux', 'reglements', 'roles'];
const PARENTS = [['alix', 'alix', 'pourAlix', 'pourSacha'], ['sacha', 'sacha', 'pourSacha', 'pourAlix']];
const mesCadeaux = (db, moi) => getDocs(query(collection(db, 'cadeaux'), where('visiblePour', 'array-contains', moi)));

test('sans connexion ou sans rôle reconnu, rien n’est lisible ni modifiable', async () => {
  for (const db of [invite(), compte('inconnu'), compte('autre')]) {
    for (const nom of COLLECTIONS) await assertFails(getDocs(collection(db, nom)));
    await assertFails(setDoc(doc(db, 'membres/x'), { prenom: 'X' }));
  }
  await assertFails(setDoc(doc(compte('inconnu'), 'roles/inconnu'), { role: 'admin' }));
});

test('les deux parents gèrent membres et événements et lisent les rôles, sans les modifier', async () => {
  for (const [uid] of PARENTS) {
    const db = compte(uid);
    for (const nom of ['membres', 'evenements', 'roles']) await assertSucceeds(getDocs(collection(db, nom)));
    for (const nom of ['membres', 'evenements']) {
      await assertSucceeds(setDoc(doc(db, nom, 'essai'), { prenom: 'x' }));
      await assertSucceeds(deleteDoc(doc(db, nom, 'essai')));
    }
    await assertFails(setDoc(doc(db, 'roles', uid), { role: 'admin', membreId: 'noe' }));
  }
});

test('aucun parent ne peut lire, modifier ni supprimer un cadeau qui lui est destiné', async () => {
  for (const [uid, moi, mien, autre] of PARENTS) {
    const db = compte(uid);
    await assertSucceeds(mesCadeaux(db, moi));
    await assertFails(getDocs(collection(db, 'cadeaux')));
    await assertFails(getDoc(doc(db, 'cadeaux', mien)));
    await assertSucceeds(getDoc(doc(db, 'cadeaux', autre)));
    await assertFails(setDoc(doc(db, 'cadeaux', mien), cadeau('noe', [moi])));
    await assertFails(updateDoc(doc(db, 'cadeaux', mien), { visiblePour: [moi] }));
    await assertFails(deleteDoc(doc(db, 'cadeaux', mien)));
  }
});

test('un parent écrit les cadeaux des autres, jamais un cadeau pour lui-même', async () => {
  const db = compte('alix');
  await assertSucceeds(setDoc(doc(db, 'cadeaux/essai'), cadeau('sacha', ['alix'])));
  await assertSucceeds(setDoc(doc(db, 'cadeaux/essai'), cadeau('noe', ['alix', 'sacha'])));
  await assertSucceeds(deleteDoc(doc(db, 'cadeaux/essai')));
  await assertFails(setDoc(doc(db, 'cadeaux/essai'), cadeau('alix', ['sacha'])));
  await assertFails(setDoc(doc(db, 'cadeaux/essai'), cadeau('alix', ['alix'])));
  await assertFails(setDoc(doc(db, 'cadeaux/essai'), cadeau('noe', ['sacha'])));
  await assertFails(setDoc(doc(db, 'cadeaux/essai'), cadeau('sacha', ['alix', 'sacha'])));
});

test('chacun ne voit et n’écrit que les remboursements qui le concernent', async () => {
  const db = compte('alix');
  await assertSucceeds(getDocs(query(collection(db, 'reglements'), where('parties', 'array-contains', 'alix'))));
  await assertFails(getDoc(doc(db, 'reglements/sachaRosa')));
  await assertFails(deleteDoc(doc(db, 'reglements/sachaRosa')));
  await assertFails(setDoc(doc(db, 'reglements/essai'), paiement('rosa', 'sacha')));
  await assertSucceeds(setDoc(doc(db, 'reglements/essai'), paiement('rosa', 'alix')));
  await assertSucceeds(deleteDoc(doc(db, 'reglements/essai')));
});
