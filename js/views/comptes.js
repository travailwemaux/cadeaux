import { el, zoneErreur, executer, confirmer } from '../dom.js';
import { soldes, lignesPour, phraseSolde, formatEuros } from '../domain.js';
import { suivre, prenomDe, pret } from './commun.js';
import { enteteEvenement } from './elements.js';

export function afficher(racine, ctx, { id }) {
  const erreur = zoneErreur();
  let cadeaux = null;
  let reglements = null;
  const nom = (membreId) => prenomDe(ctx, membreId);

  const ligne = (solde) => {
    // Créé à l'affichage : un double appui réécrit le même remboursement.
    const idReglement = ctx.depot.nouvelId('reglements');
    const bouton = el('button', { type: 'button' }, 'Remboursé');
    bouton.addEventListener('click', () => executer(bouton, erreur, async () => {
      const question = `${nom(solde.deId)} a remboursé ${formatEuros(solde.montantCentimes)} à ${nom(solde.aId)} ?`;
      if (!await confirmer(question, 'Oui, remboursé')) return;
      await ctx.depot.enregistrerReglement(idReglement, { evenementId: id, ...solde });
    }));
    return el('div', { class: 'carte' }, el('span', { class: 'texte' }, phraseSolde(solde, ctx.session, nom)), bouton);
  };

  const passe = (r) => {
    const annuler = el('button', { type: 'button', class: 'secondaire' }, 'Annuler');
    annuler.addEventListener('click', () => executer(annuler, erreur, async () => {
      if (await confirmer('Annuler ce remboursement ?', 'Oui, annuler')) await ctx.depot.supprimerReglement(r.id);
    }));
    return el('div', { class: 'carte' },
      el('span', { class: 'texte' },
        `${nom(r.deId)} → ${nom(r.aId)} : ${formatEuros(r.montantCentimes)}`,
        el('div', { class: 'discret' }, new Date(r.date).toLocaleDateString('fr-FR'))),
      annuler);
  };

  const dessiner = () => {
    if (!pret(ctx)) return;
    const evenement = ctx.etat.evenements.find((e) => e.id === id);
    if (!evenement) { ctx.naviguer('#/'); return; }
    const contenu = [];
    if (!cadeaux || !reglements) {
      contenu.push(el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
    } else {
      const lignes = lignesPour(soldes(cadeaux, reglements), ctx.session);
      contenu.push(el('h2', {}, 'À rembourser'),
        ...(lignes.length ? lignes.map(ligne) : [el('p', { class: 'discret' }, 'Tout est réglé.')]));
      if (reglements.length) {
        const tries = [...reglements].sort((a, b) => b.date.localeCompare(a.date));
        contenu.push(el('h2', {}, 'Déjà remboursé'), ...tries.map(passe));
      }
    }
    racine.replaceChildren(enteteEvenement(ctx, evenement, 'comptes'), erreur, ...contenu);
  };

  const arrets = [
    ctx.depot.observerCadeaux(ctx.session, id, (liste) => { cadeaux = liste; dessiner(); }, ctx.signalerErreur),
    ctx.depot.observerReglements(ctx.session, id, (liste) => { reglements = liste; dessiner(); }, ctx.signalerErreur),
    suivre(ctx, dessiner),
  ];
  return () => arrets.forEach((arret) => arret());
}
