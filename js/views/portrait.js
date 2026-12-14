// La photo d'un membre, ou son initiale dans un rond de couleur.
import { el } from '../dom.js';
import { initiale, teinte } from '../domain.js';

export function rond({ id, prenom, photo }, taille = '') {
  if (photo) return el('img', { class: `rond ${taille}`, src: photo, alt: '' });
  return el('span', { class: `rond t${teinte(id)} ${taille}`, 'aria-hidden': 'true' }, initiale(prenom));
}
