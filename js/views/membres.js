import { el, entete, zoneErreur, executer, confirmer } from '../dom.js';
import { membreIdDepuisPrenom, prenomPris, membreUtilise } from '../domain.js';
import { suivre, trierParPrenom } from './commun.js';

export function afficher(racine, ctx) {
  const erreur = zoneErreur();
  const liste = el('div', {}, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  const nouveau = el('input', { type: 'text', maxlength: 40, placeholder: 'Prénom', 'aria-label': 'Nouveau prénom' });
  const ajouter = el('button', { type: 'submit', disabled: true }, 'Ajouter');

  const verifier = (prenom, saufId) => {
    if (!prenom) throw new Error('Indiquez un prénom.');
    if (prenomPris(prenom, ctx.etat.membres, saufId)) throw new Error('Ce prénom existe déjà.');
  };

  const ligne = (membre) => {
    const champ = el('input', { type: 'text', maxlength: 40, value: membre.prenom, 'aria-label': `Prénom de ${membre.prenom}` });
    const corriger = el('button', { type: 'button', class: 'secondaire' }, 'OK');
    const supprimer = el('button', { type: 'button', class: 'danger', 'aria-label': `Supprimer ${membre.prenom}` }, '✕');
    corriger.addEventListener('click', () => executer(corriger, erreur, async () => {
      const prenom = champ.value.trim();
      verifier(prenom, membre.id);
      await ctx.depot.enregistrerMembre(membre.id, { prenom });
    }));
    supprimer.addEventListener('click', () => executer(supprimer, erreur, async () => {
      const { cadeaux, reglements } = await ctx.depot.lireUtilisations(ctx.session);
      if (membre.reference || membreUtilise(membre.id, { evenements: ctx.etat.evenements, cadeaux, reglements, roles: ctx.etat.roles })) {
        throw new Error(`Impossible : ${membre.prenom} figure dans un événement, un cadeau ou un compte.`);
      }
      if (await confirmer(`Supprimer ${membre.prenom} ?`, 'Supprimer')) await ctx.depot.supprimerMembre(membre.id);
    }));
    return el('div', { class: 'ligne' }, champ, corriger, supprimer);
  };

  racine.append(
    entete('Membres', { retour: '#/' }),
    erreur,
    liste,
    el('form', {
      class: 'ligne',
      onsubmit: (e) => {
        e.preventDefault();
        executer(ajouter, erreur, async () => {
          const prenom = nouveau.value.trim();
          verifier(prenom);
          await ctx.depot.enregistrerMembre(
            membreIdDepuisPrenom(prenom, ctx.etat.membres.map((m) => m.id)), { prenom });
          nouveau.value = '';
        });
      },
    }, nouveau, ajouter));

  return suivre(ctx, () => {
    ajouter.disabled = false;
    liste.replaceChildren(...trierParPrenom(ctx.etat.membres).map(ligne));
  });
}
