import { el, entete } from '../dom.js';
import { suivre } from './commun.js';

const dateFr = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { dateStyle: 'long' });

export function afficher(racine, ctx) {
  const liste = el('div', {}, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  racine.append(
    entete('Événements', { actions: el('a', { class: 'bouton secondaire', href: '#/membres' }, 'Membres') }),
    liste);
  racine.append(el('a', { class: 'bouton large', href: '#/evenement-form/nouveau' }, '+ Événement'));
  racine.append(el('button', { class: 'secondaire large', onclick: () => ctx.depot.deconnecter() }, 'Se déconnecter'));

  return suivre(ctx, () => {
    const tries = [...ctx.etat.evenements]
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.nom.localeCompare(b.nom, 'fr'));
    liste.replaceChildren(...(tries.length
      ? tries.map((e) => el('a', { class: 'carte', href: `#/e/${e.id}` },
        el('span', { class: 'texte' }, el('strong', {}, e.nom), e.date && el('div', { class: 'discret' }, dateFr(e.date)))))
      : [el('p', { class: 'discret' }, 'Aucun événement pour le moment.')]));
  });
}
