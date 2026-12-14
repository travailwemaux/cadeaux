import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadeauRetenant, ideesDisponibles, cadeauDepuisIdee, destinataire } from '../js/idees.js';

const idees = [{ id: 'b', membreId: 'leo', libelle: 'Vélo' }, { id: 'a', membreId: 'leo', libelle: 'Lego', prixCentimes: 4500, imageUrl: null },
  { id: 'c', membreId: 'julie', libelle: 'Livre' }];

test('une idée retenue n’est plus proposée ; libre à nouveau sans son cadeau', () => {
  const cadeaux = [{ id: 'k', ideeId: 'b' }];
  assert.deepEqual(ideesDisponibles(idees, cadeaux, 'leo').map((i) => i.id), ['a']);
  assert.deepEqual(ideesDisponibles(idees, [], 'leo').map((i) => i.id), ['a', 'b']);
  assert.equal(cadeauRetenant('b', cadeaux).id, 'k');
  assert.equal(cadeauRetenant('a', cadeaux), null);
});

test('cadeau créé depuis une idée', () => {
  assert.deepEqual(cadeauDepuisIdee(idees[1], 'noel'), { evenementId: 'noel', libelle: 'Lego', prixCentimes: 4500,
    imageUrl: null, payeurId: null, beneficiaires: ['leo'], donateurs: [], parts: null, ideeId: 'a' });
});

test('l’acheteur de l’idée devient « Payé par »', () => {
  assert.equal(cadeauDepuisIdee({ ...idees[1], payeurId: 'nicolas' }, 'noel').payeurId, 'nicolas');
});

test('un cadeau « à offrir » (sans destinataire) est proposé à tous, après les idées du membre', () => {
  const avec = [...idees, { id: 'd', membreId: null, libelle: 'Atlas', payeurId: 'mamie' }];
  assert.deepEqual(ideesDisponibles(avec, [], 'leo').map((i) => i.id), ['a', 'b', 'd']);
  assert.deepEqual(ideesDisponibles(avec, [], 'julie').map((i) => i.id), ['c', 'd']);
  assert.deepEqual(ideesDisponibles(avec, [{ id: 'k', ideeId: 'd' }], 'julie').map((i) => i.id), ['c']);
  const cadeau = cadeauDepuisIdee(avec[3], 'noel', 'julie');
  assert.deepEqual(cadeau.beneficiaires, ['julie']);
  assert.equal(cadeau.payeurId, 'mamie');
  assert.deepEqual(cadeauDepuisIdee(idees[1], 'noel', 'julie').beneficiaires, ['leo']);
});

test('page des idées : « à offrir » tant qu’il n’est pas attribué, puis chez son bénéficiaire', () => {
  const libre = { id: 'd', membreId: null, libelle: 'Atlas' };
  assert.equal(destinataire(libre, []), '');
  assert.equal(destinataire(libre, [{ ideeId: 'd', beneficiaires: ['julie'] }]), 'julie');
  assert.equal(destinataire(idees[0], []), 'leo');
});
