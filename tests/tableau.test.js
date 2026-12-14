import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construireTableau, repartir } from '../js/tableau.js';

const ev = { enfants: ['leo', 'julie'], participants: ['nicolas', 'charlotte', 'mamie'] };
const g = (id, prixCentimes, enfants, participants) => ({ id, prixCentimes, enfants, participants, parts: null, payeurId: null });
const cadeaux = [g('lego', 4500, ['leo'], ['nicolas']), g('echarpe', 2000, ['julie'], ['charlotte']),
  g('velo', 5000, ['leo'], ['mamie']), g('jeu', 6000, ['leo', 'julie'], ['nicolas']), g('livre', null, [], [])];

test('totaux par ligne, colonne et enfant', () => {
  const t = construireTableau(ev, cadeaux);
  assert.deepEqual(t.lignes.map((l) => [l.id, l.total]), [['leo', 9500], ['julie', 2000], ['commun', 6000]]);
  assert.deepEqual([t.colonnes.nicolas.total, t.colonnes.charlotte.total, t.colonnes.mamie.total, t.total], [10500, 2000, 5000, 17500]);
  assert.deepEqual([t.parEnfant.leo.total, t.parEnfant.julie.total], [12500, 5000]);
  assert.deepEqual(t.parEnfant.julie.parParticipant, { charlotte: 2000, nicolas: 3000 });
  assert.deepEqual(t.aPlacer, ['livre']);
});

test('les centimes concordent en ligne et en colonne', () => {
  assert.deepEqual(repartir({ a: 34, b: 33, c: 33 }, ['y', 'x']),
    { x: { a: 17, b: 17, c: 16 }, y: { a: 17, b: 16, c: 17 } });
});

test('cadeau sans prix signalé ; un seul enfant : pas de ligne commune', () => {
  const t = construireTableau({ enfants: ['leo'], participants: ['nicolas'] }, [g('x', null, ['leo'], ['nicolas'])]);
  assert.deepEqual(t.lignes.map((l) => l.id), ['leo']);
  assert.deepEqual([t.sansPrix, t.total, t.parEnfant.leo.sansPrix], [1, 0, 1]);
  assert.deepEqual(t.lignes[0].cellules.nicolas.cartes, [{ cadeauId: 'x', montant: null }]);
});
