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
  for (const [id, prenom, type] of [['sacha', 'Sacha', 'adulte'], ['alix', 'Alix', 'adulte'],
    ['mamie', 'Mamie', 'adulte'], ['leo', 'Léo', 'enfant'], ['julie', 'Julie', 'enfant']]) {
    await poser(`membres/${id}`, { prenom, type });
  }
  await poser('evenements/noel-2026', {
    nom: 'Noël 2026', date: '2026-12-25', enfants: ['leo', 'julie'], participants: ['sacha', 'alix', 'mamie'],
  });
});
await env.cleanup();
console.log('Comptes d’essai : parent1@test.local et parent2@test.local');
