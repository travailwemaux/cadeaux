import { el } from '../dom.js';

export function afficher(racine) {
  racine.append(el('div', { class: 'titre' }, el('h1', {}, 'Membres')));
  return () => {};
}
