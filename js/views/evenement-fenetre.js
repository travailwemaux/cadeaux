// Fenêtre « Nouvel événement » ou « Modifier l’événement ».
import { el, zoneErreur, executer, confirmer, ouvrirFenetre } from '../dom.js';
import { validerEvenement, retraitsImpossibles, parentsDe, changeEvenement } from '../domain.js';
import { trierParPrenom, prenomDe } from './commun.js';
import { rond } from './portrait.js';

export function ouvrirFenetreEvenement(ctx, evenement) {
  // Fixé à l'ouverture : un nouvel essai réécrit le même événement.
  const id = evenement?.id ?? ctx.depot.nouvelId('evenements');
  const parents = parentsDe(ctx.etat.roles);
  const erreur = zoneErreur();
  const nom = el('input', { type: 'text', maxlength: 60, value: evenement?.nom ?? '', placeholder: 'Noël 2026' });
  const date = el('input', { type: 'date', value: evenement?.date ?? '' });

  const groupe = (titre, coches) => {
    const cases = trierParPrenom(ctx.etat.membres).map((membre) => ({
      id: membre.id,
      case: el('input', { type: 'checkbox', checked: coches.includes(membre.id) }),
      membre,
    }));
    return {
      choisis: () => cases.filter((c) => c.case.checked).map((c) => c.id),
      element: el('fieldset', {}, el('legend', {}, titre),
        cases.length
          ? cases.map((c) => el('label', { class: 'coche' }, c.case, rond(c.membre, 'petit'), c.membre.prenom))
          : el('p', { class: 'discret' }, 'Ajoutez d’abord des membres.')),
    };
  };
  const recoivent = groupe('Qui reçoit', evenement?.beneficiaires ?? []);
  const offrent = groupe('Qui offre', evenement?.donateurs ?? parents);

  const enregistrer = el('button', { type: 'submit' }, 'Enregistrer');
  const annuler = el('button', { type: 'button', class: 'secondaire' }, 'Annuler');
  const supprimer = evenement && el('button', { type: 'button', class: 'lien danger pousse' }, 'Supprimer');

  const { fermer } = ouvrirFenetre(evenement ? 'Modifier l’événement' : 'Nouvel événement',
    el('form', {
      onsubmit: (e) => {
        e.preventDefault();
        executer(enregistrer, erreur, async () => {
          const donnees = {
            nom: nom.value.trim(), date: date.value || null,
            beneficiaires: recoivent.choisis(), donateurs: offrent.choisis(),
          };
          const erreurs = validerEvenement(donnees, ctx.etat.membres);
          if (erreurs.length) throw new Error(erreurs.join(' '));
          if (evenement) {
            const { cadeaux, reglements } = await ctx.depot.lireUtilisations();
            // Lu après l'attente : l'autre parent a pu écrire entre-temps.
            const courant = ctx.etat.evenements.find((x) => x.id === id);
            const change = changeEvenement(evenement, courant);
            if (change === 'supprime') throw new Error('Cet événement vient d’être supprimé.');
            // Un essai resté en attente figure déjà dans la liste : ce n'est pas une modification d'un autre.
            if (change === 'modifie' && changeEvenement(donnees, courant)) {
              throw new Error('Cet événement a été modifié entre-temps. Fermez la fenêtre puis rouvrez-la.');
            }
            const bloques = retraitsImpossibles(courant, donnees, cadeaux, reglements, parents);
            if (bloques.length) {
              throw new Error(`Retrait impossible, il y a des cadeaux ou des remboursements pour : ${bloques.map((b) => prenomDe(ctx, b)).join(', ')}.`);
            }
          }
          await ctx.depot.enregistrerEvenement(id, donnees);
          fermer();
          if (!evenement) ctx.naviguer(`#/evenements/${id}`);
        });
      },
    },
    el('label', {}, 'Nom', nom),
    el('label', {}, 'Date (facultative)', date),
    el('div', { class: 'groupes' }, recoivent.element, offrent.element),
    erreur,
    el('div', { class: 'ligne' }, supprimer, annuler, enregistrer)));

  annuler.addEventListener('click', fermer);
  supprimer?.addEventListener('click', () => executer(supprimer, erreur, async () => {
    if (!await confirmer(`Supprimer « ${evenement.nom} » avec ses cadeaux et ses remboursements ?`, 'Supprimer')) return;
    await ctx.depot.supprimerEvenement(evenement.id);
    fermer();
    ctx.naviguer('#/evenements');
  }));
}
