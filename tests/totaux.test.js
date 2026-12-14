import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repartir, totauxEvenement } from '../js/totaux.js';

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
