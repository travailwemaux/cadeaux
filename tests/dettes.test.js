import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dettes, depenses, phraseDette, partsARembourser, blocsRemboursement } from '../js/dettes.js';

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

const dette = (deId, aId, liste = cadeaux, r = []) => dettes(liste, r, parents).find((d) => d.deId === deId && d.aId === aId);
const D = '2026-12-15T10:00:00.000Z';
const coches = (liste, ...faits) => liste.map((c) => (faits.includes(c.id) ? { ...c, rembourses: Object.fromEntries(c.donateurs.map((d) => [d, D])) } : c));

test('parts cochées remboursées : elles ne sont plus dues', () => {
  const velo = { ...cadeaux[0], rembourses: { mamie: D } };
  assert.deepEqual(partsARembourser(velo, parents),
    [{ id: 'mamie', payeurId: 'commun', montantCentimes: 3333, date: D }]);
  assert.equal(dette('mamie', 'commun', [velo]), undefined);
  assert.equal(dette('charlotte', 'nicolas', [{ ...cadeaux[1], rembourses: { nicolas: D } }, cadeaux[2]]).montantCentimes, 2000);
});

test('blocs : une ligne par part, cochée ou non, avec le reste dû ; les lignes restent affichées', () => {
  const [mamie, parents2] = blocsRemboursement(cadeaux, [], parents);
  assert.deepEqual(mamie, { deId: 'mamie', aId: 'commun', montantCentimes: 3333, solde: false,
    lignes: [{ cadeauId: 'velo', deId: 'mamie', aId: 'commun', montantCentimes: 3333, rembourse: false }] });
  assert.deepEqual([parents2.deId, parents2.aId, parents2.montantCentimes], ['nicolas', 'charlotte', 2500]);
  assert.deepEqual(parents2.lignes.map((l) => [l.cadeauId, l.deId, l.montantCentimes]),
    [['echarpe', 'charlotte', 2000], ['lego', 'nicolas', 4500]]);
});

test('blocs : tout coché, le bloc est soldé mais garde son montant et passe après les autres', () => {
  const blocs = blocsRemboursement(coches(cadeaux, 'velo'), [], parents);
  assert.deepEqual(blocs.map((b) => [b.deId, b.solde]), [['nicolas', false], ['mamie', true]]);
  assert.equal(blocs[1].montantCentimes, 3333);
  assert.ok(blocs[1].lignes.every((l) => l.rembourse));
  const un = blocsRemboursement(coches(cadeaux, 'lego'), [], parents).find((b) => b.deId === 'charlotte');
  assert.deepEqual([un.montantCentimes, un.solde], [2000, false]);
  assert.ok(blocsRemboursement(coches(cadeaux, 'lego', 'echarpe'), [], parents).every((b) => b.deId === 'nicolas' ? b.solde : true));
});

test('blocs : un ancien remboursement par paire vient en déduction', () => {
  const r = [{ deId: 'mamie', aId: 'commun', montantCentimes: 1000 }];
  const [mamie] = blocsRemboursement(cadeaux, r, parents);
  assert.equal(mamie.montantCentimes, 2333);
  const tout = [{ deId: 'mamie', aId: 'commun', montantCentimes: 3333 }];
  assert.equal(blocsRemboursement(cadeaux, tout, parents).find((b) => b.deId === 'mamie').solde, true);
});
