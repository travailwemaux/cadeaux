import { el } from '../dom.js';
import { cadeauRetenant, destinataire } from '../idees.js';
import { COMMUN } from '../domain.js';
import { suivre, trierParPrenom, prenomDe } from './commun.js';
import { rond } from './portrait.js';
import { carte } from './carte.js';
import { ouvrirFenetreIdee } from './idee-fenetre.js';

export function afficher(racine, ctx) {
  const filtre = el('select', { class: 'filtre', 'aria-label': 'Filtrer par membre' });
  const liste = el('div', { class: 'idees' }, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  const ajouter = el('button', {
    type: 'button', disabled: true, onclick: () => ouvrirFenetreIdee(ctx, null, filtre.value),
  }, '+ Ajouter une idée');

  const piedIdee = (idee) => {
    const cadeau = cadeauRetenant(idee.id, ctx.etat.cadeaux);
    const evenement = cadeau && ctx.etat.evenements.find((e) => e.id === cadeau.evenementId);
    const payeur = cadeau ? cadeau.payeurId : idee.payeurId;
    return [
      // L'icône remplace le mot « Acheteur », qui reste lu par les lecteurs d'écran et au survol.
      payeur && el('span', { class: 'discret', title: 'Acheteur' },
        el('span', { 'aria-hidden': 'true' }, '🛒 '), el('span', { class: 'cache' }, 'Acheteur : '),
        payeur === COMMUN ? 'compte commun' : prenomDe(ctx, payeur)),
      cadeau && el('span', { class: 'etat achete evenement' }, evenement?.nom ?? 'Retenue'),
    ].filter(Boolean);
  };

  const dessiner = () => {
    const { membres, idees } = ctx.etat;
    ajouter.disabled = false;
    const choisi = filtre.value;
    filtre.replaceChildren(el('option', { value: '' }, 'Tous les membres'),
      ...trierParPrenom(membres).map((m) => el('option', { value: m.id }, m.prenom)));
    filtre.value = membres.some((m) => m.id === choisi) ? choisi : '';

    const groupe = (titre, siennes) => el('section', {},
      titre,
      el('div', { class: 'grille' },
        siennes.sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'))
          .map((i) => carte(i, { pied: piedIdee(i), onclick: () => ouvrirFenetreIdee(ctx, i) }))));
    const rangees = (id) => idees.filter((i) => destinataire(i, ctx.etat.cadeaux) === id);
    const aOffrir = filtre.value ? [] : rangees('');
    const sections = [
      ...(aOffrir.length ? [groupe(el('h2', { class: 'personne' }, '🎁 À offrir'), aOffrir)] : []),
      ...trierParPrenom(membres)
        .filter((m) => !filtre.value || m.id === filtre.value)
        .map((m) => [m, rangees(m.id)])
        .filter(([, siennes]) => siennes.length)
        .map(([m, siennes]) => groupe(el('h2', { class: 'personne' }, rond(m, 'petit'), m.prenom), siennes)),
    ];
    liste.replaceChildren(...(sections.length ? sections : [el('p', { class: 'discret' }, 'Aucune idée pour le moment.')]));
  };

  filtre.addEventListener('change', dessiner);
  racine.append(el('div', { class: 'titre' }, el('h1', {}, 'Idées cadeaux'), ajouter), filtre, liste);
  return suivre(ctx, dessiner);
}
