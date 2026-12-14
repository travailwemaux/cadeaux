import { test } from 'node:test';
import assert from 'node:assert/strict';
import { urlRelais, copierImage } from '../js/image-lien.js';

const lien = 'https://boutique.example/photo.jpg?taille=900&v=2';
const reponse = (ok, type = 'image/jpeg') => async () => ({ ok, blob: async () => ({ type }) });
const reduire = async () => 'data:image/jpeg;base64,abc';

test('demande au service une copie de 320 pixels, sans agrandir', () => {
  const adresse = new URL(urlRelais(lien));
  assert.equal(adresse.origin, 'https://wsrv.nl');
  assert.equal(adresse.searchParams.get('url'), lien);
  assert.deepEqual(['w', 'h', 'fit', 'output'].map((c) => adresse.searchParams.get(c)), ['320', '320', 'inside', 'jpg']);
  assert.ok(adresse.searchParams.has('we'));
});

test('copie l’image, ou rend null quand c’est impossible', async () => {
  assert.equal(await copierImage(lien, { recuperer: reponse(true), reduire }), 'data:image/jpeg;base64,abc');
  assert.equal(await copierImage(lien, { recuperer: reponse(false), reduire }), null);
  assert.equal(await copierImage(lien, { recuperer: reponse(true, 'text/html'), reduire }), null);
  assert.equal(await copierImage(lien, { recuperer: async () => { throw new Error('réseau'); }, reduire }), null);
  assert.equal(await copierImage('http://boutique.example/a.jpg', { recuperer: reponse(true), reduire }), null);
});
