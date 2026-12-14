// En-tête commun aux onglets de la page d'un événement.
import { el } from '../dom.js';
import { problemeRoles } from '../domain.js';
import { dateFr } from './commun.js';
import { ouvrirFenetreEvenement } from './evenement-fenetre.js';

const ONGLETS = [
  ['cadeaux', 'Cadeaux', ''], ['repartition', 'Répartition', '/repartition'],
  ['depenses', 'Dépenses et remboursements', '/depenses'],
];

export function enteteEvenement(ctx, evenement, onglet) {
  const probleme = problemeRoles(ctx.etat.roles, ctx.etat.membres);
  return [
    el('div', { class: 'titre' },
      el('div', {}, el('h1', {}, evenement.nom), evenement.date && el('span', { class: 'discret' }, dateFr(evenement.date))),
      el('button', { type: 'button', class: 'secondaire', onclick: () => ouvrirFenetreEvenement(ctx, evenement) }, 'Modifier')),
    el('nav', { class: 'onglets', 'aria-label': 'Sections de l’événement' }, ONGLETS.map(([nom, libelle, suite]) => el('a', {
      href: `#/evenements/${evenement.id}${suite}`, 'aria-current': nom === onglet ? 'page' : null,
    }, libelle))),
    probleme && el('p', { class: 'alerte' }, probleme),
  ].filter(Boolean);
}

export const evenementAbsent = () => [
  el('p', {}, 'Cet événement n’existe plus.'),
  el('a', { href: '#/evenements' }, 'Retour aux événements'),
];
