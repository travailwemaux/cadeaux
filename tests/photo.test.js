import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadrageCarre, cadrageEntier } from '../js/photo.js';

test('recadre au centre et réduit à 256 sans agrandir', () => {
  assert.deepEqual(cadrageCarre(4000, 3000), { sx: 500, sy: 0, cote: 3000, taille: 256 });
  assert.deepEqual(cadrageCarre(300, 901), { sx: 0, sy: 300, cote: 300, taille: 256 });
  assert.deepEqual(cadrageCarre(100, 120), { sx: 0, sy: 10, cote: 100, taille: 100 });
});

test('image de cadeau : réduite entière, plus grand côté à 320', () => {
  assert.deepEqual(cadrageEntier(4000, 3000), { largeur: 320, hauteur: 240 });
  assert.deepEqual(cadrageEntier(300, 900), { largeur: 107, hauteur: 320 });
  assert.deepEqual(cadrageEntier(200, 100), { largeur: 200, hauteur: 100 });
});
