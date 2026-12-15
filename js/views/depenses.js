// Onglet « Dépenses et remboursements » d'un événement.
import { el, zoneErreur, executer, confirmer } from '../dom.js';
import { COMMUN, formatEuros, parentsDe } from '../domain.js';
import { blocsRemboursement, depenses, phraseDette } from '../dettes.js';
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

  const evenementCourant = () => ctx.etat.evenements.find((e) => e.id === id);
  const cadeauxCourants = () => ctx.etat.cadeaux.filter((c) => c.evenementId === id);
  const parents = () => parentsDe(ctx.etat.roles);

  // Cocher une ligne : la part de ce participant est remboursée ; la décocher la remet à rembourser.
  const cocher = (ligne, coche) => executer(coche, erreur, async () => {
    const voulu = coche.checked;
    try {
      // « update » refuserait un cadeau supprimé entre-temps ; on le dit plutôt que d'échouer sans explication.
      if (!cadeauxCourants().some((c) => c.id === ligne.cadeauId)) throw new Error('Ce cadeau vient d’être supprimé.');
      await ctx.depot.marquerRembourses([{ cadeauId: ligne.cadeauId, membreId: ligne.deId, rembourse: voulu }]);
    } catch (e) {
      coche.checked = !voulu;
      throw e;
    }
  });

  // En négatif : la part que l'autre doit de son côté, déduite.
  const ligneCadeau = (bloc, l, cadeaux) => {
    const c = cadeaux.get(l.cadeauId);
    const pour = c.beneficiaires.map(prenom).join(', ');
    const deduit = l.deId !== bloc.deId;
    const libelle = `${deduit ? 'Déduit : ' : ''}${c.libelle}${pour ? ` (pour ${pour})` : ''}`;
    const coche = el('input', { type: 'checkbox', checked: l.rembourse });
    coche.addEventListener('change', () => cocher(l, coche));
    return el('li', { class: l.rembourse ? 'fait' : null },
      el('label', { class: 'coche' }, coche, el('span', {}, libelle)),
      el('span', { class: 'montant' }, deduit ? `− ${formatEuros(l.montantCentimes)}` : formatEuros(l.montantCentimes)));
  };

  const blocRemboursement = (bloc, cadeaux) => el('div', { class: `carte ligne-argent${bloc.solde ? ' solde' : ''}` },
    el('span', { class: 'texte' },
      el('strong', {}, phraseDette(bloc, prenom)),
      el('ul', { class: 'detail-dette' }, ...bloc.lignes.map((l) => ligneCadeau(bloc, l, cadeaux)))),
    bloc.solde && el('span', { class: 'etat achete' }, '✓ Remboursé'));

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
    const titre = el('h2', {}, 'Remboursements');
    if (!reglements) return [titre, el('p', { class: 'discret' }, 'Chargement…')];
    const cadeaux = new Map(cadeauxCourants().map((c) => [c.id, c]));
    const blocs = blocsRemboursement(cadeauxCourants(), reglements, parents());
    const passes = [...reglements].sort((a, b) => b.date.localeCompare(a.date));
    return [
      titre,
      erreur,
      ...(blocs.length ? blocs.map((b) => blocRemboursement(b, cadeaux))
        : [el('p', { class: 'discret' }, 'Aucun remboursement à prévoir.')]),
      passes.length > 0 && el('h2', {}, 'Anciens remboursements'),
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
