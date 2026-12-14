// Carte d'un cadeau ou d'une idée : image, prix, libellé.
import { el } from '../dom.js';
import { formatEuros } from '../domain.js';

const sansImage = () => el('span', { class: 'sans-image', 'aria-hidden': 'true' }, '🎁');

export function carte({ libelle, prixCentimes, imageUrl }, { pied, onclick }) {
  let visuel = sansImage();
  if (imageUrl) {
    visuel = el('img', { src: imageUrl, alt: '', referrerpolicy: 'no-referrer', loading: 'lazy' });
    visuel.addEventListener('error', () => visuel.replaceWith(sansImage()));
  }
  return el('button', { type: 'button', class: 'carte-cadeau', onclick },
    el('span', { class: 'visuel' }, visuel,
      el('span', { class: 'prix' }, prixCentimes ? formatEuros(prixCentimes) : 'sans prix')),
    el('span', { class: 'nom' }, libelle),
    pied && el('span', { class: 'pied' }, pied));
}
