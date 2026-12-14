// Données d'essai pour les émulateurs uniquement (npm run emulateurs, puis npm run seed).
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';

const AUTH = 'http://127.0.0.1:9099';
const MOT_DE_PASSE_ESSAI = 'essai-1234';

async function creerCompte(email) {
  const reponse = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: MOT_DE_PASSE_ESSAI }),
  });
  const corps = await reponse.json();
  if (!corps.localId) throw new Error(`Compte ${email} : ${corps.error?.message}`);
  return corps.localId;
}

await fetch(`${AUTH}/emulator/v1/projects/demo-cadeaux/accounts`, { method: 'DELETE' });
const env = await initializeTestEnvironment({
  projectId: 'demo-cadeaux',
  firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync('firestore.rules', 'utf8') },
});
await env.clearFirestore();

const parent1 = await creerCompte('parent1@test.local');
const parent2 = await creerCompte('parent2@test.local');

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const poser = (chemin, donnees) => setDoc(doc(db, chemin), donnees);
  await poser(`roles/${parent1}`, { role: 'admin', membreId: 'sacha' });
  await poser(`roles/${parent2}`, { role: 'admin', membreId: 'alix' });
  for (const [id, prenom] of [['sacha', 'Sacha'], ['alix', 'Alix'], ['mamie', 'Mamie'], ['leo', 'Léo'], ['julie', 'Julie']]) {
    await poser(`membres/${id}`, { prenom });
  }
  await poser('evenements/noel-2026', {
    nom: 'Noël 2026', date: '2026-12-25', beneficiaires: ['leo', 'julie', 'mamie'], donateurs: ['sacha', 'alix', 'mamie'],
  });
  for (const [id, membreId, libelle, prixCentimes] of [['lego', 'leo', 'Lego pompiers', 4500],
    ['velo', 'leo', 'Draisienne', 5000], ['echarpe', 'julie', 'Écharpe', 2000]]) {
    await poser(`idees/${id}`, { membreId, libelle, prixCentimes, imageUrl: null });
  }
  for (const [id, libelle, prixCentimes, payeurId, beneficiaires, donateurs] of [
    ['puzzle', 'Puzzle', 3000, 'sacha', ['julie'], ['sacha', 'mamie']],
    ['console', 'Jeu de société', 6000, 'commun', ['leo'], ['alix', 'mamie']]]) {
    await poser(`cadeaux/${id}`, {
      evenementId: 'noel-2026', libelle, prixCentimes, imageUrl: null, payeurId, beneficiaires, donateurs, parts: null,
    });
  }
});
await env.cleanup();
console.log('Comptes d’essai : parent1@test.local et parent2@test.local');
