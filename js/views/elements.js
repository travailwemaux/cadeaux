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

export function enteteEvenement(ctx, evenement, actif) {
  const onglet = (nom, libelle, href) => el('a', { class: `bouton${actif === nom ? '' : ' secondaire'}`, href }, libelle);
  return el('div', {},
    entete(evenement.nom, {
      retour: '#/',
      actions: el('a', { class: 'bouton secondaire', href: `#/evenement-form/${evenement.id}` }, 'Modifier'),
    }),
    el('nav', { class: 'onglets' },
      onglet('cadeaux', 'Cadeaux', `#/e/${evenement.id}`),
      onglet('comptes', 'Comptes', `#/e/${evenement.id}/comptes`)));
}
