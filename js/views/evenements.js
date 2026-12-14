import { el } from '../dom.js';
import { formatEuros } from '../domain.js';
import { totauxEvenement } from '../totaux.js';
import { suivre, dateFr } from './commun.js';
import { rond } from './portrait.js';
import { ouvrirFenetreEvenement } from './evenement-fenetre.js';

export function afficher(racine, ctx) {
  const liste = el('div', {}, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  const nouveau = el('button', { type: 'button', disabled: true, onclick: () => ouvrirFenetreEvenement(ctx, null) },
    '+ Nouvel événement');

  const carteEvenement = (evenement) => {
    const cadeaux = ctx.etat.cadeaux.filter((c) => c.evenementId === evenement.id);
    const { total } = totauxEvenement(evenement, cadeaux);
    const membres = evenement.beneficiaires.map((id) => ctx.etat.membres.find((m) => m.id === id)).filter(Boolean);
    return el('a', { class: 'carte carte-evenement', href: `#/evenements/${evenement.id}` },
      el('strong', {}, evenement.nom),
      evenement.date && el('span', { class: 'discret' }, dateFr(evenement.date)),
      el('span', { class: 'ronds', 'aria-label': `Pour ${membres.map((m) => m.prenom).join(', ')}` },
        membres.map((m) => rond(m, 'petit'))),
      el('span', {}, `${cadeaux.length} cadeau${cadeaux.length > 1 ? 'x' : ''} · ${formatEuros(total)}`));
  };

  racine.append(el('div', { class: 'titre' }, el('h1', {}, 'Événements'), nouveau), liste);
  return suivre(ctx, () => {
    nouveau.disabled = false;
    const tries = [...ctx.etat.evenements]
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.nom.localeCompare(b.nom, 'fr'));
    liste.replaceChildren(tries.length
      ? el('div', { class: 'grille large-grille' }, tries.map(carteEvenement))
      : el('p', { class: 'discret' }, 'Aucun événement pour le moment.'));
  });
}
