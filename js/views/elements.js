// Morceaux d'interface communs aux écrans d'un événement.
import { el, entete } from '../dom.js';

// Image du cadeau, ou une icône si elle est absente ou ne se charge pas.
export function vignette(url) {
  const icone = () => el('span', { class: 'vignette vide', 'aria-hidden': 'true' }, '🎁');
  if (!url) return icone();
  const image = el('img', { class: 'vignette', src: url, alt: '', referrerpolicy: 'no-referrer' });
  image.addEventListener('error', () => image.replaceWith(icone()));
  return image;
}

export function enteteEvenement(evenement) {
  return entete(evenement.nom, {
    retour: '#/',
    actions: el('a', { class: 'bouton secondaire', href: `#/evenement-form/${evenement.id}` }, 'Modifier'),
  });
}
