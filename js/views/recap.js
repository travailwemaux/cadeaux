import { el, zoneErreur, executer, confirmer } from '../dom.js';
import { COMMUN, parsePrix, formatEuros, parentsDe } from '../domain.js';
import { construireTableau } from '../tableau.js';
import { dettes, depenses, validerReglement } from '../dettes.js';
import { suivre, prenomDe, nomDe, pret, trierParPrenom } from './commun.js';
import { enteteEvenement } from './elements.js';

export function afficher(racine, ctx, { id }) {
  const erreur = zoneErreur();
  let cadeaux = null;
  let reglements = null;
  // Montants en cours de saisie, gardés quand l'écran est redessiné.
  const saisies = new Map();

  const dettesActuelles = () => dettes(cadeaux, reglements, parentsDe(ctx.etat.roles));
  const debiteur = (i) => (i === COMMUN ? 'Le compte commun' : prenomDe(ctx, i));
  const aQui = (i) => (i === COMMUN ? 'au compte commun' : `à ${prenomDe(ctx, i)}`);

  const ligneDette = ({ deId, aId, montantCentimes }) => {
    // Créé à l'affichage : un double appui réécrit le même remboursement.
    const idReglement = ctx.depot.nouvelId('reglements');
    const cle = JSON.stringify([deId, aId, montantCentimes]);
    const champ = el('input', {
      type: 'text', inputmode: 'decimal', 'aria-label': `Montant remboursé par ${debiteur(deId)}`,
      value: saisies.get(cle) ?? formatEuros(montantCentimes),
    });
    champ.addEventListener('input', () => saisies.set(cle, champ.value));
    const bouton = el('button', { type: 'button' }, 'Remboursé');
    bouton.addEventListener('click', () => executer(bouton, erreur, async () => {
      const montant = parsePrix(champ.value);
      const controler = () => {
        const du = dettesActuelles().find((d) => d.deId === deId && d.aId === aId)?.montantCentimes ?? 0;
        const erreurs = validerReglement(montant, du);
        if (erreurs.length) throw new Error(erreurs.join(' '));
      };
      controler();
      const question = `${debiteur(deId)} a remboursé ${formatEuros(montant)} ${aQui(aId)} ?`;
      if (!await confirmer(question, 'Oui, remboursé')) return;
      controler(); // L'autre parent a pu l'enregistrer pendant la confirmation.
      await ctx.depot.enregistrerReglement(idReglement, { evenementId: id, deId, aId, montantCentimes: montant });
      saisies.delete(cle);
    }));
    return el('div', { class: 'carte dette' },
      el('span', { class: 'texte' }, `${debiteur(deId)} doit ${formatEuros(montantCentimes)} ${aQui(aId)}`),
      champ, bouton);
  };

  const passe = (r) => {
    const annuler = el('button', { type: 'button', class: 'secondaire' }, 'Annuler');
    annuler.addEventListener('click', () => executer(annuler, erreur, async () => {
      if (await confirmer('Annuler ce remboursement ?', 'Oui, annuler')) await ctx.depot.supprimerReglement(r.id);
    }));
    return el('div', { class: 'carte' },
      el('span', { class: 'texte' },
        `${debiteur(r.deId)} → ${nomDe(ctx, r.aId)} : ${formatEuros(r.montantCentimes)}`,
        el('div', { class: 'discret' }, new Date(r.date).toLocaleDateString('fr-FR'))),
      annuler);
  };

  const sectionDepenses = (evenement) => {
    const d = depenses(cadeaux);
    const membres = trierParPrenom(ctx.etat.membres);
    const colonnes = membres.filter((m) => evenement.participants.includes(m.id));
    const enfants = membres.filter((m) => evenement.enfants.includes(m.id));
    const t = construireTableau(evenement, cadeaux.filter((c) => c.payeurId));
    const montant = (v) => (v ? formatEuros(v) : '—');
    const ligne = (titre, valeur, detail) => el('div', { class: 'carte' },
      el('span', { class: 'texte' }, el('strong', {}, titre), detail && el('div', { class: 'discret' }, detail)),
      el('span', { class: 'prix' }, valeur));
    const libelles = new Map(cadeaux.map((c) => [c.id, c.libelle]));

    return [
      el('h2', {}, 'Dépenses'),
      el('div', { class: 'etroit' },
        ligne('Total acheté', formatEuros(d.achete)),
        ligne('Restant à acheter', formatEuros(d.aAcheter.total),
          d.aAcheter.sansPrix > 0 && `+ ${d.aAcheter.sansPrix} sans prix`),
        d.nonAttribues.length > 0 && el('p', { class: 'alerte' },
          `Achetés mais pas placés dans le tableau : ${d.nonAttribues.map((i) => libelles.get(i)).join(', ')}.`)),
      el('h2', {}, 'Cadeaux achetés, par enfant et par participant'),
      el('div', { class: 'defilant' }, el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}), colonnes.map((p) => el('th', { scope: 'col' }, p.prenom)),
          el('th', { class: 'total', scope: 'col' }, 'Total'))),
        el('tbody', {},
          enfants.map((e) => el('tr', {},
            el('th', { scope: 'row' }, e.prenom),
            colonnes.map((p) => el('td', {}, montant(t.parEnfant[e.id].parParticipant[p.id]))),
            el('td', { class: 'total somme' }, formatEuros(t.parEnfant[e.id].total)))),
          el('tr', {},
            el('th', { scope: 'row' }, 'Total'),
            colonnes.map((p) => el('td', { class: 'somme' }, formatEuros(t.colonnes[p.id].total))),
            el('td', { class: 'total somme' }, formatEuros(t.total)))))),
      el('h2', {}, 'Qui a acheté quoi'),
      el('div', { class: 'etroit' },
        Object.keys(d.parPayeur).length === 0 && el('p', { class: 'discret' }, 'Rien n’est encore acheté.'),
        Object.entries(d.parPayeur).map(([payeur, total]) => ligne(nomDe(ctx, payeur), formatEuros(total),
          cadeaux.filter((c) => c.payeurId === payeur)
            .map((c) => `${c.libelle} (${formatEuros(c.prixCentimes)})`).join(', ')))),
    ];
  };

  const dessiner = () => {
    if (!pret(ctx)) return;
    const evenement = ctx.etat.evenements.find((e) => e.id === id);
    if (!evenement) { ctx.naviguer('#/'); return; }
    if (!cadeaux || !reglements) {
      racine.replaceChildren(enteteEvenement(evenement, 'recap'),
        el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
      return;
    }
    const lignes = dettesActuelles();
    const tries = [...reglements].sort((a, b) => b.date.localeCompare(a.date));
    racine.replaceChildren(
      enteteEvenement(evenement, 'recap'),
      el('h2', {}, 'À rembourser'),
      erreur,
      el('div', { class: 'etroit' },
        lignes.length ? lignes.map(ligneDette) : el('p', { class: 'discret' }, 'Tout est réglé.'),
        tries.length > 0 && el('h2', {}, 'Déjà remboursé'),
        tries.map(passe)),
      ...sectionDepenses(evenement));
  };

  const arrets = [
    ctx.depot.observerCadeaux(id, (liste) => { cadeaux = liste; dessiner(); }, ctx.signalerErreur),
    ctx.depot.observerReglements(id, (liste) => { reglements = liste; dessiner(); }, ctx.signalerErreur),
    suivre(ctx, dessiner),
  ];
  return () => arrets.forEach((arret) => arret());
}
