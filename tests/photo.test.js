import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadrageCarre } from '../js/photo.js';

test('recadre au centre et réduit à 256 sans agrandir', () => {
  assert.deepEqual(cadrageCarre(4000, 3000), { sx: 500, sy: 0, cote: 3000, taille: 256 });
  assert.deepEqual(cadrageCarre(300, 901), { sx: 0, sy: 300, cote: 300, taille: 256 });
  assert.deepEqual(cadrageCarre(100, 120), { sx: 0, sy: 10, cote: 100, taille: 100 });
});
