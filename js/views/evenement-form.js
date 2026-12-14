import { el, entete, zoneErreur, executer, confirmer } from '../dom.js';
import { validerEvenement, retraitsImpossibles, parentsDe } from '../domain.js';
import { quandPret, trierParPrenom, prenomDe } from './commun.js';

export function afficher(racine, ctx, { id }) {
  return quandPret(ctx, () => {
    const existant = ctx.etat.evenements.find((e) => e.id === id);
    if (id !== 'nouveau' && !existant) { ctx.naviguer('#/'); return; }
    // Créé à l'ouverture : un double appui réécrit le même document.
    const idFinal = existant?.id ?? ctx.depot.nouvelId('evenements');
    const parents = parentsDe(ctx.etat.roles);
    const erreur = zoneErreur();
    const nom = el('input', { type: 'text', maxlength: 60, value: existant?.nom ?? '', placeholder: 'Noël 2026' });
    const date = el('input', { type: 'date', value: existant?.date ?? '' });

    const groupe = (titre, type, coches) => {
      const cases = trierParPrenom(ctx.etat.membres.filter((m) => m.type === type)).map((m) => ({
        id: m.id,
        prenom: m.prenom,
        coche: el('input', { type: 'checkbox', checked: coches.includes(m.id) }),
      }));
      return {
        choisis: () => cases.filter((c) => c.coche.checked).map((c) => c.id),
        element: el('fieldset', {},
          el('legend', {}, titre),
          cases.length
            ? cases.map((c) => el('label', { class: 'coche' }, c.coche, c.prenom))
            : el('p', { class: 'discret' }, 'Ajoutez d’abord des membres.')),
      };
    };
    const enfants = groupe('Enfants', 'enfant', existant?.enfants ?? []);
    const participants = groupe('Participants', 'adulte', existant?.participants ?? parents);
    const bouton = el('button', { type: 'submit', class: 'large' }, 'Enregistrer');

    racine.append(
      entete(existant ? 'Modifier l’événement' : 'Nouvel événement', { retour: existant ? `#/e/${existant.id}` : '#/' }),
      el('form', {
        onsubmit: (e) => {
          e.preventDefault();
          executer(bouton, erreur, async () => {
            const donnees = {
              nom: nom.value.trim(), date: date.value || null,
              enfants: enfants.choisis(), participants: participants.choisis(),
            };
            const erreurs = validerEvenement(donnees, ctx.etat.membres);
            if (erreurs.length) throw new Error(erreurs.join(' '));
            if (existant) {
              const { cadeaux, reglements } = await ctx.depot.lireUtilisations();
              const bloques = retraitsImpossibles(existant, donnees, cadeaux, reglements, parents);
              if (bloques.length) {
                throw new Error(`Retrait impossible, il y a des cadeaux ou des remboursements pour : ${bloques.map((b) => prenomDe(ctx, b)).join(', ')}.`);
              }
            }
            await ctx.depot.enregistrerEvenement(idFinal, donnees);
            ctx.naviguer(`#/e/${idFinal}`);
          });
        },
      },
      el('label', {}, 'Nom', nom),
      el('label', {}, 'Date (facultative)', date),
      el('div', { class: 'groupes' }, enfants.element, participants.element),
      erreur,
      bouton));

    if (existant) {
      const supprimer = el('button', { type: 'button', class: 'danger large etroit' }, 'Supprimer l’événement');
      supprimer.addEventListener('click', () => executer(supprimer, erreur, async () => {
        if (!await confirmer(`Supprimer « ${existant.nom} » avec ses cadeaux et ses remboursements ?`, 'Supprimer')) return;
        await ctx.depot.supprimerEvenement(existant.id);
        ctx.naviguer('#/');
      }));
      racine.append(supprimer);
    }
  });
}
