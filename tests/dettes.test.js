import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dettes, depenses, validerReglement, phraseDette } from '../js/dettes.js';

const parents = ['charlotte', 'nicolas'];
const g = (id, prixCentimes, payeurId, donateurs) => ({ id, prixCentimes, payeurId, donateurs, beneficiaires: ['leo'], parts: null });
const cadeaux = [g('velo', 10000, 'commun', ['charlotte', 'nicolas', 'mamie']), g('lego', 4500, 'charlotte', ['nicolas']),
  g('echarpe', 2000, 'nicolas', ['charlotte']), g('livre', 1000, null, ['mamie'])];

test('compte commun : les parents ne doivent rien ; entre parents, les dettes se compensent', () => {
  assert.deepEqual(dettes(cadeaux, [], parents), [
    { deId: 'mamie', aId: 'commun', montantCentimes: 3333 },
    { deId: 'nicolas', aId: 'charlotte', montantCentimes: 2500 },
  ]);
});

test('remboursement partiel, puis solde inversé si le cadeau disparaît', () => {
  const r = [{ deId: 'mamie', aId: 'commun', montantCentimes: 1000 }];
  assert.equal(dettes(cadeaux, r, parents)[0].montantCentimes, 2333);
  assert.deepEqual(dettes([], r, parents), [{ deId: 'commun', aId: 'mamie', montantCentimes: 1000 }]);
});

test('dépenses', () => {
  const d = depenses([...cadeaux, g('seul', 700, 'commun', []), g('x', null, null, [])]);
  assert.equal(d.achete, 17200);
  assert.deepEqual(d.aAcheter, { total: 1000, sansPrix: 1 });
  assert.deepEqual(d.parPayeur, { commun: 10700, charlotte: 4500, nicolas: 2000 });
  assert.deepEqual(d.nonAttribues, ['seul']);
});

test('un remboursement ne dépasse pas la dette', () => {
  assert.deepEqual(validerReglement(3333, 3333), []);
  for (const m of [null, 0, -1, 3334]) assert.equal(validerReglement(m, 3333).length, 1, String(m));
});

test('phrase d’une dette', () => {
  const prenom = (id) => ({ mamie: 'Mamie', sacha: 'Sacha' })[id];
  const phrase = (deId, aId) => phraseDette({ deId, aId, montantCentimes: 4500 }, prenom);
  assert.equal(phrase('mamie', 'sacha'), 'Mamie doit 45 € à Sacha');
  assert.equal(phrase('mamie', 'commun'), 'Mamie doit 45 € au compte commun');
  assert.equal(phrase('commun', 'mamie'), 'Le compte commun doit 45 € à Mamie');
});
