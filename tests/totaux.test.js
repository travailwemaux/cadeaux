import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repartir, totauxEvenement, croiser, evenementParDefaut, repartition } from '../js/totaux.js';

const ev = { beneficiaires: ['leo', 'julie'], donateurs: ['nicolas', 'charlotte', 'mamie'] };
const g = (id, prixCentimes, beneficiaires, donateurs) => ({ id, prixCentimes, beneficiaires, donateurs, parts: null });
const cadeaux = [g('lego', 4500, ['leo'], ['nicolas']), g('echarpe', 2000, ['julie'], ['charlotte']),
  g('velo', 5000, ['leo'], ['mamie']), g('jeu', 6000, ['leo', 'julie'], ['nicolas']), g('livre', null, ['leo'], [])];

test('totaux et sections', () => {
  const t = totauxEvenement(ev, cadeaux);
  assert.deepEqual([t.total, t.sansPrix], [17500, 1]);
  assert.deepEqual(t.parBeneficiaire.leo, { total: 12500, sansPrix: 1, nombre: 3, communs: 1 });
  assert.deepEqual(t.parBeneficiaire.julie, { total: 5000, sansPrix: 0, nombre: 1, communs: 1 });
  assert.deepEqual([t.parDonateur.nicolas.total, t.parDonateur.charlotte.total, t.parDonateur.mamie.total], [10500, 2000, 5000]);
  assert.deepEqual(t.sansDonateur, { total: 0, sansPrix: 1 });
  assert.deepEqual(t.sections, [{ id: 'leo', cadeaux: ['lego', 'velo', 'livre'] },
    { id: 'julie', cadeaux: ['echarpe'] }, { id: 'commun', cadeaux: ['jeu'] }]);
});

test('sans donateur : partagé entre bénéficiaires, et rien ne disparaît', () => {
  const t = totauxEvenement(ev, [g('x', 101, ['leo', 'julie'], []), g('y', 500, ['parti'], ['ancien'])]);
  assert.deepEqual([t.parBeneficiaire.julie.total, t.parBeneficiaire.leo.total, t.sansDonateur.total], [51, 50, 101]);
  assert.deepEqual([t.parBeneficiaire.parti.total, t.parDonateur.ancien.total, t.total], [500, 500, 601]);
  assert.ok(t.sections.some((s) => s.id === 'parti' && s.cadeaux.includes('y')));
});

test('un seul bénéficiaire : pas de section commune', () => {
  const t = totauxEvenement({ beneficiaires: ['leo'], donateurs: ['nicolas'] }, [g('x', null, ['leo'], ['nicolas'])]);
  assert.deepEqual(t.sections, [{ id: 'leo', cadeaux: ['x'] }]);
  assert.deepEqual([t.parDonateur.nicolas.sansPrix, t.sansPrix], [1, 1]);
});

test('les centimes concordent en ligne et en colonne', () => {
  assert.deepEqual(repartir({ a: 34, b: 33, c: 33 }, ['y', 'x']),
    { x: { a: 17, b: 17, c: 16 }, y: { a: 17, b: 16, c: 17 } });
});

test('qui offre à qui', () => {
  const t = croiser(ev, cadeaux);
  const ligne = (id) => t.lignes.find((l) => l.id === id);
  assert.deepEqual([ligne('leo').parDonateur, ligne('leo').total], [{ nicolas: 7500, mamie: 5000 }, 12500]);
  assert.deepEqual([ligne('julie').parDonateur, ligne('julie').total], [{ charlotte: 2000, nicolas: 3000 }, 5000]);
  assert.deepEqual(t.colonnes, [{ id: 'nicolas', total: 10500 }, { id: 'charlotte', total: 2000 }, { id: 'mamie', total: 5000 }]);
  assert.deepEqual([t.sansDonateur, t.total], [0, 17500]);
});

test('qui offre à qui : sans donateur et personnes retirées', () => {
  const t = croiser(ev, [g('x', 101, ['leo', 'julie'], []), g('y', 500, ['parti'], ['ancien'])]);
  assert.deepEqual(t.lignes.map((l) => [l.id, l.sansDonateur, l.total]), [['leo', 50, 50], ['julie', 51, 51], ['parti', 0, 500]]);
  assert.equal(t.colonnes.find((c) => c.id === 'ancien').total, 500);
  assert.deepEqual([t.sansDonateur, t.total], [101, 601]);
});

test('événement affiché par défaut', () => {
  const e = (id, date) => ({ id, nom: id, date });
  const defaut = (...liste) => evenementParDefaut(liste, '2026-12-14')?.id ?? null;
  assert.equal(defaut(e('passe', '2026-06-01'), e('noel', '2026-12-25'), e('loin', '2027-03-01')), 'noel');
  assert.equal(defaut(e('jour', '2026-12-14'), e('noel', '2026-12-25')), 'jour');
  assert.equal(defaut(e('vieux', '2025-12-25'), e('recent', '2026-06-01'), e('libre', null)), 'recent');
  assert.equal(defaut(e('b', null), e('a', null)), 'a');
  assert.equal(defaut(), null);
});

test('répartition : qui offre quoi à qui', () => {
  const t = repartition(ev, [...cadeaux, g('seul', 101, ['leo', 'julie'], [])]);
  const ligne = (id) => t.lignes.find((l) => l.id === id);
  assert.deepEqual(t.donateurs, ['nicolas', 'charlotte', 'mamie']);
  assert.deepEqual(ligne('leo').cases.nicolas, [{ id: 'lego', montant: 4500 }, { id: 'jeu', montant: 3000 }]);
  assert.deepEqual(ligne('julie').cases.nicolas, [{ id: 'jeu', montant: 3000 }]);
  assert.deepEqual(ligne('leo').sansDonateur, [{ id: 'livre', montant: null }, { id: 'seul', montant: 50 }]);
  assert.deepEqual(ligne('julie').sansDonateur, [{ id: 'seul', montant: 51 }]);
  assert.equal(t.avecSansDonateur, true);
});
