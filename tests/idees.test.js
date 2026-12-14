import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadeauRetenant, ideesDisponibles, cadeauDepuisIdee } from '../js/idees.js';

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
