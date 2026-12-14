import { el, entete, zoneErreur, executer, confirmer } from '../dom.js';
import { membreIdDepuisPrenom, prenomPris, membreUtilise, parentsDe } from '../domain.js';
import { suivre, trierParPrenom } from './commun.js';

const TYPES = [['enfant', 'Enfant'], ['adulte', 'Adulte']];

const choixType = (valeur, etiquette) => {
  const choix = el('select', { 'aria-label': etiquette },
    el('option', { value: '' }, '— Enfant ou adulte —'),
    TYPES.map(([v, libelle]) => el('option', { value: v }, libelle)));
  choix.value = valeur ?? '';
  return choix;
};

export function afficher(racine, ctx) {
  const erreur = zoneErreur();
  const liste = el('div', {}, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  const nouveau = el('input', { type: 'text', maxlength: 40, placeholder: 'Prénom', 'aria-label': 'Nouveau prénom' });
  const nouveauType = choixType('', 'Enfant ou adulte');
  const ajouter = el('button', { type: 'submit', disabled: true }, 'Ajouter');

  const verifier = (prenom, type, saufId) => {
    if (!prenom) throw new Error('Indiquez un prénom.');
    if (!type) throw new Error('Précisez : enfant ou adulte.');
    if (prenomPris(prenom, ctx.etat.membres, saufId)) throw new Error('Ce prénom existe déjà.');
  };
  const utilise = async (membre) => {
    const { cadeaux, reglements } = await ctx.depot.lireUtilisations();
    return membre.reference
      || membreUtilise(membre.id, { evenements: ctx.etat.evenements, cadeaux, reglements, roles: ctx.etat.roles });
  };

  const ligne = (membre) => {
    const champ = el('input', { type: 'text', maxlength: 40, value: membre.prenom, 'aria-label': `Prénom de ${membre.prenom}` });
    const type = choixType(membre.type, `Type de ${membre.prenom}`);
    const corriger = el('button', { type: 'button', class: 'secondaire' }, 'OK');
    const supprimer = el('button', { type: 'button', class: 'danger', 'aria-label': `Supprimer ${membre.prenom}` }, '✕');
    corriger.addEventListener('click', () => executer(corriger, erreur, async () => {
      const prenom = champ.value.trim();
      verifier(prenom, type.value, membre.id);
      // Un parent saisi par erreur comme enfant doit toujours pouvoir être corrigé.
      const parentCorrige = type.value === 'adulte' && parentsDe(ctx.etat.roles).includes(membre.id);
      if (membre.type && type.value !== membre.type && !parentCorrige && await utilise(membre)) {
        throw new Error(`Impossible : ${membre.prenom} figure déjà dans un événement, un cadeau ou un compte.`);
      }
      await ctx.depot.enregistrerMembre(membre.id, { prenom, type: type.value });
    }));
    supprimer.addEventListener('click', () => executer(supprimer, erreur, async () => {
      if (await utilise(membre)) {
        throw new Error(`Impossible : ${membre.prenom} figure dans un événement, un cadeau ou un compte.`);
      }
      if (await confirmer(`Supprimer ${membre.prenom} ?`, 'Supprimer')) await ctx.depot.supprimerMembre(membre.id);
    }));
    return el('div', { class: 'ligne' }, champ, type, corriger, supprimer);
  };

  racine.append(
    entete('Membres', { retour: '#/' }),
    erreur,
    el('div', { class: 'etroit' }, liste),
    el('form', {
      class: 'ligne',
      onsubmit: (e) => {
        e.preventDefault();
        executer(ajouter, erreur, async () => {
          const prenom = nouveau.value.trim();
          verifier(prenom, nouveauType.value);
          await ctx.depot.enregistrerMembre(
            membreIdDepuisPrenom(prenom, ctx.etat.membres.map((m) => m.id)), { prenom, type: nouveauType.value });
          nouveau.value = '';
        });
      },
    }, nouveau, nouveauType, ajouter));

  return suivre(ctx, () => {
    ajouter.disabled = false;
    liste.replaceChildren(...trierParPrenom(ctx.etat.membres).map(ligne));
  });
}
