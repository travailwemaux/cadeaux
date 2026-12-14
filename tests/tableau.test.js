import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construireTableau, repartir, deposer, besoinChoix, lireGlisse } from '../js/tableau.js';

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

const c = (o) => ({ id: 'velo', prixCentimes: 5000, enfants: ['leo'], participants: ['mamie'], parts: null, ...o });
const en = (ligne, participantId) => ({ ligne, participantId });
const vue = (r) => [r.enfants, r.participants];

test('déposer un cadeau à placer', () => {
  const neuf = c({ enfants: [], participants: [] });
  assert.deepEqual(vue(deposer(neuf, ev, null, en('julie', 'nicolas'))), [['julie'], ['nicolas']]);
  assert.deepEqual(vue(deposer(neuf, ev, null, en('commun', 'nicolas'))), [['leo', 'julie'], ['nicolas']]);
  assert.deepEqual(vue(deposer(c({ participants: [] }), ev, null, en('julie', 'mamie'))), [['julie'], ['mamie']]);
});

test('déplacer, partager, changer de ligne, retirer', () => {
  const deux = c({ participants: ['mamie', 'nicolas'], parts: { mamie: 4000, nicolas: 1000 } });
  const depuis = en('leo', 'mamie');
  assert.deepEqual(deposer(deux, ev, depuis, en('leo', 'charlotte')).participants.sort(), ['charlotte', 'nicolas']);
  assert.deepEqual(deposer(deux, ev, depuis, en('leo', 'charlotte'), 'partager').participants.sort(), ['charlotte', 'mamie', 'nicolas']);
  assert.equal(deposer(deux, ev, depuis, en('leo', 'charlotte')).parts, null);
  assert.equal(deposer(deux, ev, depuis, en('leo', 'nicolas')), deux);
  const ligne = deposer(deux, ev, depuis, en('julie', 'mamie'));
  assert.deepEqual([ligne.enfants, ligne.parts], [['julie'], deux.parts]);
  assert.deepEqual(vue(deposer(deux, ev, depuis, null)), [[], []]);
  assert.deepEqual(deposer(deux, ev, null, en('leo', 'charlotte')).participants, ['charlotte']);
});

test('carte dont le participant a changé entre-temps : rien ne bouge', () => {
  const cadeau = c({ participants: ['nicolas'] });
  assert.equal(deposer(cadeau, ev, en('leo', 'mamie'), en('leo', 'charlotte')), cadeau);
});

test('un commun à deux enfants sur trois le reste en changeant de colonne', () => {
  const trois = { ...ev, enfants: ['leo', 'julie', 'zoe'] };
  const com = c({ enfants: ['leo', 'julie'] });
  assert.deepEqual(deposer(com, trois, en('commun', 'mamie'), en('commun', 'nicolas')).enfants, ['leo', 'julie']);
});

test('quand demander déplacer ou partager ; contenu étranger ignoré', () => {
  assert.equal(besoinChoix(c(), en('leo', 'nicolas')), true);
  assert.equal(besoinChoix(c(), en('julie', 'mamie')), false);
  assert.equal(besoinChoix(c({ participants: [] }), en('leo', 'nicolas')), false);
  assert.equal(besoinChoix(c(), null), false);
  for (const t of ['', 'bonjour', '{}', '[1]', 'null', '{"cadeauId":"x","source":{"ligne":1}}']) assert.equal(lireGlisse(t), null, t);
  assert.deepEqual(lireGlisse('{"cadeauId":"velo","source":null}'), { cadeauId: 'velo', source: null });
});

test('lâcher sur la liste une carte prise dans la liste ne retire rien', () => {
  const cadeau = c({ participants: ['mamie', 'nicolas'], parts: { mamie: 4000, nicolas: 1000 } });
  assert.equal(deposer(cadeau, ev, null, null), cadeau);
});

test('un cadeau partagé sans prix compte une seule fois sur sa ligne', () => {
  const t = construireTableau(ev, [g('x', null, ['leo'], ['nicolas', 'mamie'])]);
  assert.deepEqual([t.lignes[0].sansPrix, t.sansPrix], [1, 1]);
  assert.deepEqual([t.colonnes.nicolas.sansPrix, t.colonnes.mamie.sansPrix], [1, 1]);
});
