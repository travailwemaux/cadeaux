import { el, zoneErreur, executer, confirmer } from '../dom.js';
import { usagesMembre, problemeRoles } from '../domain.js';
import { suivre, trierParPrenom } from './commun.js';
import { rond } from './portrait.js';
import { ouvrirFenetreMembre } from './membre-fenetre.js';

export function afficher(racine, ctx) {
  const erreur = zoneErreur();
  const probleme = el('p', { class: 'alerte', hidden: true });
  const liste = el('div', {}, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  const ajouter = el('button', { type: 'button', disabled: true, onclick: () => ouvrirFenetreMembre(ctx, null) },
    '+ Ajouter un membre');

  // Relu au moment de supprimer : seules les données actuelles comptent.
  const usages = async (membre) => {
    const { idees, cadeaux, reglements } = await ctx.depot.lireUtilisations();
    return usagesMembre(membre.id, { idees, evenements: ctx.etat.evenements, cadeaux, reglements, roles: ctx.etat.roles });
  };

  const action = (classe, libelle, icone, membre) => el('button', {
    type: 'button', class: `lien ${classe}`, 'aria-label': `${libelle} ${membre.prenom}`,
  }, el('span', { class: 'texte' }, libelle), el('span', { class: 'icone', 'aria-hidden': 'true' }, icone));

  const ligne = (membre) => {
    const modifier = action('modifier', 'Modifier', '✎', membre);
    const supprimer = action('danger', 'Supprimer', '🗑', membre);
    modifier.addEventListener('click', () => ouvrirFenetreMembre(ctx, membre));
    supprimer.addEventListener('click', () => executer(supprimer, erreur, async () => {
      const liens = await usages(membre);
      if (liens.length) throw new Error(`Impossible de supprimer ${membre.prenom}, qui figure dans : ${liens.join(', ')}.`);
      if (await confirmer(`Supprimer ${membre.prenom} ?`, 'Supprimer')) await ctx.depot.supprimerMembre(membre.id);
    }));
    return el('tr', {},
      el('td', { class: 'colonne-photo' }, rond(membre)),
      el('td', { class: 'prenom' }, membre.prenom),
      el('td', { class: 'actions' }, modifier, supprimer));
  };

  const tableau = (membres) => el('table', { class: 'carte' },
    el('thead', {}, el('tr', {},
      el('th', { scope: 'col' }, 'Photo'),
      el('th', { scope: 'col' }, 'Prénom'),
      el('th', { scope: 'col' }, el('span', { class: 'cache' }, 'Actions')))),
    el('tbody', {}, trierParPrenom(membres).map(ligne)));

  racine.append(
    el('div', { class: 'titre' }, el('h1', {}, 'Membres'), ajouter),
    probleme,
    erreur,
    liste);

  return suivre(ctx, () => {
    const { membres, roles } = ctx.etat;
    ajouter.disabled = false;
    const texte = problemeRoles(roles, membres);
    probleme.textContent = texte ?? '';
    probleme.hidden = !texte;
    liste.replaceChildren(membres.length ? tableau(membres) : el('p', { class: 'discret' }, 'Aucun membre pour le moment.'));
  });
}
