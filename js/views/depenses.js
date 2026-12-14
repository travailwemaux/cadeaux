// Onglet « Dépenses et remboursements » d'un événement.
import { el } from '../dom.js';
import { COMMUN, formatEuros } from '../domain.js';
import { depenses } from '../dettes.js';
import { suivre, prenomDe } from './commun.js';
import { enteteEvenement, evenementAbsent } from './entete-evenement.js';

const ligne = (titre, valeur, detail) => el('div', { class: 'carte ligne-argent' },
  el('span', { class: 'texte' }, el('strong', {}, titre), detail && el('div', { class: 'discret' }, detail)),
  valeur && el('strong', {}, valeur));

export function afficher(racine, ctx, { id }) {
  const page = el('div', {}, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  racine.append(page);
  const nomDe = (i) => (i === COMMUN ? 'Compte commun' : prenomDe(ctx, i));

  const sectionDepenses = (cadeaux) => {
    const d = depenses(cadeaux);
    const libelles = new Map(cadeaux.map((c) => [c.id, c.libelle]));
    const nonAttribues = d.nonAttribues.map((c) => libelles.get(c));
    const payeurs = Object.entries(d.parPayeur).sort(([a], [b]) => nomDe(a).localeCompare(nomDe(b), 'fr'));
    return [
      el('p', { class: 'resume' }, el('strong', {}, `Acheté ${formatEuros(d.achete)}`),
        ` · Reste à acheter ${formatEuros(d.aAcheter.total)}`,
        d.aAcheter.sansPrix > 0 && ` + ${d.aAcheter.sansPrix} sans prix`),
      nonAttribues.length > 0 && el('p', { class: 'alerte' },
        `Payés mais offerts par personne, leur prix n’est réclamé à personne : ${nonAttribues.join(', ')}.`),
      el('h2', {}, 'Qui a payé'),
      ...(payeurs.length
        ? payeurs.map(([payeur, total]) => ligne(nomDe(payeur), formatEuros(total),
          cadeaux.filter((c) => c.payeurId === payeur)
            .map((c) => `${c.libelle} (${formatEuros(c.prixCentimes)})`).join(', ')))
        : [el('p', { class: 'discret' }, 'Rien n’est encore acheté.')]),
    ];
  };

  return suivre(ctx, () => {
    const evenement = ctx.etat.evenements.find((e) => e.id === id);
    if (!evenement) {
      page.replaceChildren(...evenementAbsent());
      return;
    }
    const cadeaux = ctx.etat.cadeaux.filter((c) => c.evenementId === id);
    page.replaceChildren(
      ...enteteEvenement(ctx, evenement, 'depenses'),
      el('div', { class: 'etroit' }, sectionDepenses(cadeaux)));
  });
}
