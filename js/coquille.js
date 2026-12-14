// Menu à gauche et zone de contenu. Sur écran étroit, le menu se replie derrière ☰.
import { el } from './dom.js';

const PAGES = [
  ['Tableau de bord'],
  ['Événements', 'evenements'],
  ['Idées cadeaux', 'idees'],
  ['Membres', 'membres'],
];

const logo = () => el('p', { class: 'logo' }, 'cadeaux', el('span', {}, '.'));

export function creerCoquille({ deconnecter }) {
  const bouton = el('button', {
    type: 'button', class: 'burger', 'aria-label': 'Menu', 'aria-expanded': 'false', 'aria-controls': 'menu',
  }, '☰');
  const liens = new Map();
  const menu = el('nav', { class: 'menu', id: 'menu', 'aria-label': 'Menu principal' },
    logo(),
    PAGES.map(([libelle, page]) => {
      if (!page) return el('span', { class: 'entree inactive' }, libelle, el('small', {}, 'bientôt'));
      const lien = el('a', { class: 'entree', href: `#/${page}`, onclick: () => fermerMenu() }, libelle);
      liens.set(page, lien);
      return lien;
    }),
    el('button', { type: 'button', class: 'entree bas', onclick: deconnecter }, 'Se déconnecter'));
  const voile = el('div', { class: 'voile', onclick: () => fermerMenu() });
  const contenu = el('main', { class: 'contenu' });
  const noeud = el('div', { class: 'app' },
    el('header', { class: 'barre' }, bouton, logo()), menu, voile, contenu);

  function ouvrir(oui) {
    noeud.classList.toggle('menu-ouvert', oui);
    bouton.setAttribute('aria-expanded', String(oui));
  }
  function fermerMenu() { ouvrir(false); }
  bouton.addEventListener('click', () => ouvrir(!noeud.classList.contains('menu-ouvert')));
  noeud.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && noeud.classList.contains('menu-ouvert')) {
      fermerMenu();
      bouton.focus();
    }
  });
  function activer(page) {
    for (const [nom, lien] of liens) {
      if (nom === page) lien.setAttribute('aria-current', 'page');
      else lien.removeAttribute('aria-current');
    }
  }
  return { noeud, contenu, fermerMenu, activer };
}
