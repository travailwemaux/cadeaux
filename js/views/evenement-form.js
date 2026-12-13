import { el, entete, zoneErreur, executer, confirmer } from '../dom.js';
import { retraitsImpossibles } from '../domain.js';
import { quandPret, trierParPrenom, prenomDe } from './commun.js';

export function afficher(racine, ctx, { id }) {
  return quandPret(ctx, () => {
    const existant = ctx.etat.evenements.find((e) => e.id === id);
    if (id !== 'nouveau' && !existant) { ctx.naviguer('#/'); return; }
    // Créé à l'ouverture : un double appui réécrit le même document.
    const idFinal = existant?.id ?? ctx.depot.nouvelId('evenements');
    const erreur = zoneErreur();
    const nom = el('input', { type: 'text', maxlength: 60, value: existant?.nom ?? '', placeholder: 'Noël 2026' });
    const date = el('input', { type: 'date', value: existant?.date ?? '' });
    const cases = trierParPrenom(ctx.etat.membres).map((m) => ({
      id: m.id,
      prenom: m.prenom,
      coche: el('input', { type: 'checkbox', checked: existant?.participants.includes(m.id) ?? false }),
    }));
    const bouton = el('button', { type: 'submit', class: 'large' }, 'Enregistrer');

    racine.append(
      entete(existant ? 'Modifier l’événement' : 'Nouvel événement', { retour: existant ? `#/e/${existant.id}` : '#/' }),
      el('form', {
        onsubmit: (e) => {
          e.preventDefault();
          executer(bouton, erreur, async () => {
            if (!nom.value.trim()) throw new Error('Indiquez un nom.');
            const participants = cases.filter((c) => c.coche.checked).map((c) => c.id);
            if (existant) {
              const { cadeaux } = await ctx.depot.lireUtilisations(ctx.session);
              const bloques = retraitsImpossibles(existant, participants, cadeaux, ctx.session.membreId);
              if (bloques.length) {
                throw new Error(bloques.includes(ctx.session.membreId)
                  ? 'Vous ne pouvez pas vous retirer vous-même d’un événement.'
                  : `Retrait impossible, des cadeaux existent pour : ${bloques.map((b) => prenomDe(ctx, b)).join(', ')}.`);
              }
            }
            await ctx.depot.enregistrerEvenement(idFinal, { nom: nom.value.trim(), date: date.value || null, participants });
            ctx.naviguer(`#/e/${idFinal}`);
          });
        },
      },
      el('label', {}, 'Nom', nom),
      el('label', {}, 'Date (facultative)', date),
      el('fieldset', {},
        el('legend', {}, 'Participants'),
        cases.length
          ? cases.map((c) => el('label', { class: 'coche' }, c.coche, c.prenom))
          : el('p', { class: 'discret' }, 'Ajoutez d’abord des membres.')),
      erreur,
      bouton));

    if (existant) {
      const supprimer = el('button', { type: 'button', class: 'danger large' }, 'Supprimer l’événement');
      supprimer.addEventListener('click', () => executer(supprimer, erreur, async () => {
        if (!await confirmer(`Supprimer « ${existant.nom} » avec ses cadeaux et ses remboursements ?`, 'Supprimer')) return;
        await ctx.depot.supprimerEvenement(ctx.session, existant.id);
        ctx.naviguer('#/');
      }));
      racine.append(supprimer);
    }
  });
}
