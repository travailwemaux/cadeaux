import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dettes, detailDette, depenses, validerReglement, phraseDette, etatRemboursement, partsARembourser, casesDeReglement,
} from '../js/dettes.js';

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

test('seule la somme encore due, au centime près, peut être remboursée', () => {
  assert.deepEqual(validerReglement(3333, 3333), []);
  for (const du of [0, 3332, 3334]) assert.equal(validerReglement(3333, du).length, 1, String(du));
});

const dette = (deId, aId, liste = cadeaux, r = []) => dettes(liste, r, parents).find((d) => d.deId === deId && d.aId === aId);
const detail = (deId, aId, liste = cadeaux, r = []) => detailDette(dette(deId, aId, liste, r), liste, r, parents);

test('détail d’une dette : les cadeaux concernés, ceux de l’autre en déduction', () => {
  assert.deepEqual(detail('mamie', 'commun'), { lignes: [{ cadeauId: 'velo', montantCentimes: 3333 }], ajustementCentimes: 0 });
  assert.deepEqual(detail('nicolas', 'charlotte'), {
    lignes: [{ cadeauId: 'lego', montantCentimes: 4500 }, { cadeauId: 'echarpe', montantCentimes: -2000 }],
    ajustementCentimes: 0,
  });
});

test('détail : un cadeau déjà remboursé disparaît, seul le nouveau reste', () => {
  const r = [{ deId: 'nicolas', aId: 'charlotte', montantCentimes: 2500, lignes: detail('nicolas', 'charlotte').lignes }];
  const liste = [...cadeaux, g('ballon', 800, 'charlotte', ['nicolas'])];
  assert.deepEqual(detail('nicolas', 'charlotte', liste, r),
    { lignes: [{ cadeauId: 'ballon', montantCentimes: 800 }], ajustementCentimes: 0 });
});

test('détail : après un cadeau retiré, la somme à rendre est rattachée à ce cadeau', () => {
  const r = [{ deId: 'mamie', aId: 'commun', montantCentimes: 3333, lignes: [{ cadeauId: 'velo', montantCentimes: 3333 }] }];
  assert.deepEqual(detail('commun', 'mamie', [], r),
    { lignes: [{ cadeauId: 'velo', montantCentimes: 3333 }], ajustementCentimes: 0 });
});

test('détail : un ancien remboursement sans liste est retiré du total, une seule fois', () => {
  const ancien = { deId: 'mamie', aId: 'commun', montantCentimes: 1000 };
  const avant = detail('mamie', 'commun', cadeaux, [ancien]);
  assert.deepEqual(avant, { lignes: [{ cadeauId: 'velo', montantCentimes: 3333 }], ajustementCentimes: -1000 });
  const solde = { deId: 'mamie', aId: 'commun', montantCentimes: 2333, lignes: avant.lignes };
  const liste = [...cadeaux, g('ballon', 900, 'commun', ['mamie'])];
  assert.deepEqual(detail('mamie', 'commun', liste, [ancien, solde]),
    { lignes: [{ cadeauId: 'ballon', montantCentimes: 900 }], ajustementCentimes: 0 });
});

test('phrase d’une dette', () => {
  const prenom = (id) => ({ mamie: 'Mamie', sacha: 'Sacha' })[id];
  const phrase = (deId, aId) => phraseDette({ deId, aId, montantCentimes: 4500 }, prenom);
  assert.equal(phrase('mamie', 'sacha'), 'Mamie doit 45 € à Sacha');
  assert.equal(phrase('mamie', 'commun'), 'Mamie doit 45 € au compte commun');
  assert.equal(phrase('commun', 'mamie'), 'Le compte commun doit 45 € à Mamie');
});

test('parts cochées remboursées : elles ne sont plus dues, le cadeau passe à « remboursé »', () => {
  const velo = { ...cadeaux[0], rembourses: { mamie: '2026-12-15T10:00:00.000Z' } };
  assert.equal(etatRemboursement(cadeaux[0], parents), 'attente');
  assert.equal(etatRemboursement(velo, parents), 'rembourse');
  assert.equal(etatRemboursement(g('seul', 700, null, ['mamie']), parents), null);
  assert.deepEqual(partsARembourser(velo, parents),
    [{ id: 'mamie', payeurId: 'commun', montantCentimes: 3333, date: '2026-12-15T10:00:00.000Z' }]);
  assert.equal(dette('mamie', 'commun', [velo]), undefined);
  assert.equal(dette('charlotte', 'nicolas', [{ ...cadeaux[1], rembourses: { nicolas: 'x' } }, cadeaux[2]]).montantCentimes, 2000);
});

test('une dette se règle en cochant les parts, y compris celles déduites ; sinon null', () => {
  assert.deepEqual(casesDeReglement(dette('nicolas', 'charlotte'), cadeaux, [], parents),
    [{ cadeauId: 'lego', membreId: 'nicolas' }, { cadeauId: 'echarpe', membreId: 'charlotte' }]);
  const partiel = [{ deId: 'mamie', aId: 'commun', montantCentimes: 1000, lignes: [{ cadeauId: 'velo', montantCentimes: 1000 }] }];
  assert.equal(casesDeReglement(dette('mamie', 'commun', cadeaux, partiel), cadeaux, partiel, parents), null);
});
