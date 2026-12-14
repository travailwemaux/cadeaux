// « + Ajouter un cadeau » : une idée en réserve, ou un nouveau cadeau.
import { el, ouvrirFenetre } from '../dom.js';
import { COMMUN, formatEuros } from '../domain.js';
import { ideesDisponibles, cadeauDepuisIdee } from '../idees.js';
import { prenomDe } from './commun.js';
import { ouvrirFenetreCadeau } from './cadeau-fenetre.js';

const vide = (evenement, beneficiaires) => ({
  evenementId: evenement.id, libelle: '', prixCentimes: null, imageUrl: null, payeurId: null,
  beneficiaires, donateurs: [], parts: null,
});

export function ouvrirAjout(ctx, evenement, sectionId) {
  // Une idée est pour une seule personne : rien à proposer pour un cadeau commun.
  if (sectionId === COMMUN) {
    ouvrirFenetreCadeau(ctx, evenement, vide(evenement, [...evenement.beneficiaires]));
    return;
  }
  const prenom = prenomDe(ctx, sectionId);
  const idees = ideesDisponibles(ctx.etat.idees, ctx.etat.cadeaux, sectionId);
  const choisir = (cadeau) => { fermer(); ouvrirFenetreCadeau(ctx, evenement, cadeau); };

  const { fermer } = ouvrirFenetre(`Ajouter un cadeau pour ${prenom}`,
    el('div', { class: 'choix-idees' },
      idees.length
        ? idees.map((idee) => el('button', {
          type: 'button', class: 'choix-idee', onclick: () => choisir(cadeauDepuisIdee(idee, evenement.id, sectionId)),
        },
        idee.imageUrl
          ? el('img', { src: idee.imageUrl, alt: '', referrerpolicy: 'no-referrer' })
          : el('span', { class: 'sans-image', 'aria-hidden': 'true' }, '🎁'),
        el('span', { class: 'nom' }, idee.libelle),
        el('span', { class: 'discret' }, idee.prixCentimes ? formatEuros(idee.prixCentimes) : 'sans prix',
          idee.payeurId && ' · déjà acheté', !idee.membreId && ' · à offrir')))
        : el('p', { class: 'discret' }, `Aucune idée en réserve pour ${prenom}.`)),
    el('div', { class: 'ligne' },
      el('button', { type: 'button', class: 'secondaire', onclick: () => fermer() }, 'Annuler'),
      el('button', { type: 'button', onclick: () => choisir(vide(evenement, [sectionId])) }, 'Nouveau cadeau')));
}
