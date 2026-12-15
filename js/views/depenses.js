// Onglet « Dépenses et remboursements » d'un événement.
import { el, zoneErreur, executer, confirmer } from '../dom.js';
import { COMMUN, formatEuros, parentsDe } from '../domain.js';
import {
  dettes, detailDette, casesDeReglement, etatRemboursement, partsARembourser, depenses, validerReglement, debiteur, aQui, phraseDette,
} from '../dettes.js';
import { suivre, pret, prenomDe } from './commun.js';
import { enteteEvenement, evenementAbsent } from './entete-evenement.js';
import { ouvrirFenetreRemboursement } from './remboursement-fenetre.js';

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

  const evenementCourant = () => ctx.etat.evenements.find((e) => e.id === id);
  const cadeauxCourants = () => ctx.etat.cadeaux.filter((c) => c.evenementId === id);
  const dettesActuelles = () => dettes(cadeauxCourants(), reglements, parentsDe(ctx.etat.roles));

  const signe = (montant) => `${montant < 0 ? '−' : '+'} ${formatEuros(Math.abs(montant))}`;

  // Les cadeaux qui font la somme ; en négatif, ceux que l'autre doit de son côté.
  const detail = (dette) => {
    const cadeaux = new Map(cadeauxCourants().map((c) => [c.id, c]));
    const { lignes, ajustementCentimes } = detailDette(dette, cadeauxCourants(), reglements, parentsDe(ctx.etat.roles));
    // Le libellé d'un cadeau ouvre sa fiche de remboursement.
    const item = (libelle, montant, cadeauId) => el('li', {},
      cadeauId
        ? el('button', { type: 'button', class: 'lien texte-lien', onclick: () => ouvrirFenetreRemboursement(ctx, cadeauId) }, libelle)
        : el('span', {}, libelle),
      el('span', { class: 'montant' }, montant < 0 ? signe(montant) : formatEuros(montant)));
    return el('ul', { class: 'detail-dette discret' },
      ...lignes.map(({ cadeauId, montantCentimes }) => {
        const c = cadeaux.get(cadeauId);
        const pour = c?.beneficiaires.map(prenom).join(', ');
        const libelle = c ? `${c.libelle}${pour ? ` (pour ${pour})` : ''}` : 'Cadeau retiré';
        return item(montantCentimes < 0 ? `Déduit : ${libelle}` : libelle, montantCentimes, c && cadeauId);
      }),
      ajustementCentimes !== 0 && item('Remboursements précédents', ajustementCentimes));
  };

  const ligneDette = (dette) => {
    const { deId, aId, montantCentimes } = dette;
    // Créé à l'affichage : un double appui réécrit le même remboursement.
    const idReglement = ctx.depot.nouvelId('reglements');
    const bouton = el('button', {
      type: 'button', 'aria-label': `Remboursé : ${phraseDette(dette, prenom)}`,
    }, 'Remboursé');
    bouton.addEventListener('click', () => executer(bouton, erreur, async () => {
      const controler = () => {
        if (!evenementCourant()) throw new Error('Cet événement vient d’être supprimé.');
        const du = dettesActuelles().find((d) => d.deId === deId && d.aId === aId)?.montantCentimes ?? 0;
        const erreurs = validerReglement(montantCentimes, du);
        if (erreurs.length) throw new Error(erreurs.join(' '));
      };
      controler();
      const question = `${debiteur(deId, prenom)} a remboursé ${formatEuros(montantCentimes)} ${aQui(aId, prenom)} ?`;
      if (!await confirmer(question, 'Oui, remboursé')) return;
      controler(); // L'autre parent a pu l'enregistrer pendant la confirmation.
      const parents = parentsDe(ctx.etat.roles);
      // Cases cochées sur les cadeaux quand la dette s'y prête ; sinon, un remboursement enregistré.
      const cases = casesDeReglement(dette, cadeauxCourants(), reglements, parents);
      if (cases) {
        await ctx.depot.marquerRembourses(cases.map((c) => ({ ...c, rembourse: true })));
        return;
      }
      const { lignes } = detailDette(dette, cadeauxCourants(), reglements, parents);
      await ctx.depot.enregistrerReglement(idReglement, { evenementId: id, deId, aId, montantCentimes, lignes });
    }));
    return el('div', { class: 'carte ligne-argent' },
      el('span', { class: 'texte' }, el('strong', {}, phraseDette(dette, prenom)), detail(dette)), bouton);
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

  const ligneCadeauRembourse = (c) => {
    const total = partsARembourser(c, parentsDe(ctx.etat.roles)).reduce((somme, p) => somme + p.montantCentimes, 0);
    return el('div', { class: 'carte ligne-argent' },
      el('span', { class: 'texte' },
        el('button', { type: 'button', class: 'lien texte-lien', onclick: () => ouvrirFenetreRemboursement(ctx, c.id) }, c.libelle),
        el('div', { class: 'discret' }, `Pour ${c.beneficiaires.map(prenom).join(', ')}`)),
      el('span', { class: 'etat achete' }, '✓ Remboursé'), el('strong', {}, formatEuros(total)));
  };

  const sectionRemboursements = () => {
    const titre = el('h2', {}, 'À rembourser');
    if (!reglements) return [titre, el('p', { class: 'discret' }, 'Chargement…')];
    const lignes = dettesActuelles();
    const passes = [...reglements].sort((a, b) => b.date.localeCompare(a.date));
    const parents = parentsDe(ctx.etat.roles);
    const soldes = cadeauxCourants().filter((c) => etatRemboursement(c, parents) === 'rembourse')
      .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));
    return [
      titre,
      erreur,
      ...(lignes.length ? lignes.map(ligneDette) : [el('p', { class: 'discret' }, 'Tout est réglé.')]),
      soldes.length + passes.length > 0 && el('h2', {}, 'Déjà remboursé'),
      ...soldes.map(ligneCadeauRembourse),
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
    const [total, alerte, ...payeurs] = sectionDepenses(cadeauxCourants());
    page.replaceChildren(
      ...enteteEvenement(ctx, evenement, 'depenses'),
      el('div', { class: 'depenses' }, total, alerte, sectionRemboursements(), payeurs));
  };

  const arrets = [
    ctx.depot.observerReglements(id, (liste) => { reglements = liste; if (pret(ctx)) dessiner(); }, ctx.signalerErreur),
    suivre(ctx, dessiner),
  ];
  return () => arrets.forEach((arret) => arret());
}
