// Onglet « Dépenses et remboursements » d'un événement.
import { el, zoneErreur, executer, confirmer } from '../dom.js';
import { COMMUN, parsePrix, formatEuros, parentsDe } from '../domain.js';
import { dettes, depenses, validerReglement, debiteur, aQui, phraseDette } from '../dettes.js';
import { suivre, pret, prenomDe } from './commun.js';
import { enteteEvenement, evenementAbsent } from './entete-evenement.js';

const ligne = (titre, valeur, detail) => el('div', { class: 'carte ligne-argent' },
  el('span', { class: 'texte' }, el('strong', {}, titre), detail && el('div', { class: 'discret' }, detail)),
  valeur && el('strong', {}, valeur));

export function afficher(racine, ctx, { id }) {
  const page = el('div', {}, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  racine.append(page);
  const nomDe = (i) => (i === COMMUN ? 'Compte commun' : prenomDe(ctx, i));
  const prenom = (i) => prenomDe(ctx, i);
  const erreur = zoneErreur();
  let reglements = null;
  // Montants en cours de saisie, gardés quand l'écran est redessiné.
  const saisies = new Map();

  const evenementCourant = () => ctx.etat.evenements.find((e) => e.id === id);
  const cadeauxCourants = () => ctx.etat.cadeaux.filter((c) => c.evenementId === id);
  const dettesActuelles = () => dettes(cadeauxCourants(), reglements, parentsDe(ctx.etat.roles));

  const ligneDette = (dette) => {
    const { deId, aId, montantCentimes } = dette;
    // Créé à l'affichage : un double appui réécrit le même remboursement.
    const idReglement = ctx.depot.nouvelId('reglements');
    // La saisie suit les deux personnes : elle reste si la somme due change.
    const cle = JSON.stringify([deId, aId]);
    const champ = el('input', {
      type: 'text', inputmode: 'decimal', 'aria-label': `Montant remboursé par ${debiteur(deId, prenom)} ${aQui(aId, prenom)}`,
      value: saisies.get(cle) ?? formatEuros(montantCentimes),
    });
    champ.addEventListener('input', () => saisies.set(cle, champ.value));
    const bouton = el('button', { type: 'button' }, 'Remboursé');
    bouton.addEventListener('click', () => executer(bouton, erreur, async () => {
      const montant = parsePrix(champ.value);
      const controler = () => {
        if (!evenementCourant()) throw new Error('Cet événement vient d’être supprimé.');
        const du = dettesActuelles().find((d) => d.deId === deId && d.aId === aId)?.montantCentimes ?? 0;
        const erreurs = validerReglement(montant, du);
        if (erreurs.length) throw new Error(erreurs.join(' '));
      };
      controler();
      const question = `${debiteur(deId, prenom)} a remboursé ${formatEuros(montant)} ${aQui(aId, prenom)} ?`;
      if (!await confirmer(question, 'Oui, remboursé')) return;
      controler(); // L'autre parent a pu l'enregistrer pendant la confirmation.
      // Effacée avant d'écrire : l'écran se redessine dès l'écriture, avec le reste dû.
      saisies.delete(cle);
      try {
        await ctx.depot.enregistrerReglement(idReglement, { evenementId: id, deId, aId, montantCentimes: montant });
      } catch (e) {
        saisies.set(cle, champ.value);
        throw e;
      }
    }));
    return el('div', { class: 'carte ligne-argent' },
      el('span', { class: 'texte' }, phraseDette(dette, prenom)), champ, bouton);
  };

  const ligneRembourse = (r) => {
    const annuler = el('button', { type: 'button', class: 'secondaire' }, 'Annuler');
    annuler.addEventListener('click', () => executer(annuler, erreur, async () => {
      if (await confirmer('Annuler ce remboursement ?', 'Oui, annuler')) await ctx.depot.supprimerReglement(r.id);
    }));
    const jour = new Date(r.date).toLocaleDateString('fr-FR', { dateStyle: 'long' });
    return el('div', { class: 'carte ligne-argent' },
      el('span', { class: 'texte' }, `${nomDe(r.deId)} → ${nomDe(r.aId)} : ${formatEuros(r.montantCentimes)}`,
        el('div', { class: 'discret' }, jour)),
      annuler);
  };

  const sectionRemboursements = () => {
    const titre = el('h2', {}, 'À rembourser');
    if (!reglements) return [titre, el('p', { class: 'discret' }, 'Chargement…')];
    const lignes = dettesActuelles();
    const passes = [...reglements].sort((a, b) => b.date.localeCompare(a.date));
    return [
      titre,
      erreur,
      ...(lignes.length ? lignes.map(ligneDette) : [el('p', { class: 'discret' }, 'Tout est réglé.')]),
      passes.length > 0 && el('h2', {}, 'Déjà remboursé'),
      ...passes.map(ligneRembourse),
    ];
  };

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

  const dessiner = () => {
    const evenement = evenementCourant();
    if (!evenement) {
      page.replaceChildren(...evenementAbsent());
      return;
    }
    // Un montant en cours de frappe garde le curseur malgré le redessin.
    const actif = page.contains(document.activeElement) && document.activeElement.matches('input')
      ? document.activeElement.getAttribute('aria-label') : null;
    const [total, alerte, ...payeurs] = sectionDepenses(cadeauxCourants());
    page.replaceChildren(
      ...enteteEvenement(ctx, evenement, 'depenses'),
      el('div', { class: 'depenses' }, total, alerte, sectionRemboursements(), payeurs));
    if (actif) page.querySelector(`input[aria-label="${CSS.escape(actif)}"]`)?.focus();
  };

  const arrets = [
    ctx.depot.observerReglements(id, (liste) => { reglements = liste; if (pret(ctx)) dessiner(); }, ctx.signalerErreur),
    suivre(ctx, dessiner),
  ];
  return () => arrets.forEach((arret) => arret());
}
