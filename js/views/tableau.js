// Tableau de bord d'un événement : budget, qui offre à qui, ce qui reste à faire.
import { el } from '../dom.js';
import { formatEuros, parentsDe, problemeRoles } from '../domain.js';
import { totauxEvenement, croiser, evenementParDefaut } from '../totaux.js';
import { dettes, depenses, phraseDette } from '../dettes.js';
import { suivre, pret, prenomDe, dateFr } from './commun.js';

const euros = (montant) => (montant ? formatEuros(montant) : '—');

const chiffre = (libelle, valeur, detail) => el('div', { class: 'carte chiffre' },
  el('span', { class: 'discret' }, libelle), el('strong', {}, valeur), detail && el('span', { class: 'discret' }, detail));

export function afficher(racine, ctx, { id }) {
  const page = el('div', { class: 'tableau-de-bord' }, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  racine.append(page);
  // Remboursements de l'événement affiché : réabonné quand il change.
  let suivi = { id: null, arret: () => {}, reglements: null };

  const suivreReglements = (evenementId) => {
    if (suivi.id === evenementId) return;
    suivi.arret();
    const courant = { id: evenementId, reglements: null };
    suivi = courant;
    courant.arret = ctx.depot.observerReglements(evenementId, (liste) => {
      courant.reglements = liste;
      if (suivi === courant && pret(ctx)) dessiner();
    }, ctx.signalerErreur);
  };

  const nom = (i) => prenomDe(ctx, i);
  const parPrenom = (a, b) => nom(a.id).localeCompare(nom(b.id), 'fr');
  const noms = (ids) => ids.map(nom).join(', ');

  const tableau = (evenement, cadeaux) => {
    if (!cadeaux.length) return el('p', { class: 'discret' }, 'Aucun cadeau pour le moment.');
    const t = croiser(evenement, cadeaux);
    const sansPrix = cadeaux.filter((c) => !c.prixCentimes);
    const sansDonateur = cadeaux.filter((c) => !c.donateurs.length);
    const colonnes = [...t.colonnes].sort(parPrenom);
    const ligne = (titre, valeurs, total) => el('tr', {},
      el('th', { scope: 'row' }, titre), valeurs.map((v) => el('td', {}, euros(v))),
      t.sansDonateur > 0 && el('td', {}, euros(total.sansDonateur)), el('td', { class: 'total' }, euros(total.total)));
    return [
      t.total === 0
        ? el('p', { class: 'discret' }, 'Aucun prix renseigné pour le moment.')
        : el('div', { class: 'carte defilant' }, el('table', { class: 'croise' },
          el('thead', {}, el('tr', {}, el('td', {}),
            colonnes.map((c) => el('th', { scope: 'col' }, nom(c.id))),
            t.sansDonateur > 0 && el('th', { scope: 'col' }, 'Sans donateur'),
            el('th', { scope: 'col' }, 'Total'))),
          el('tbody', {},
            [...t.lignes].sort(parPrenom).map((l) => ligne(nom(l.id), colonnes.map((c) => l.parDonateur[c.id]), l)),
            ligne('Total', colonnes.map((c) => c.total), t)))),
      sansPrix.length > 0 && el('p', { class: 'discret' }, `Sans prix, non comptés : ${sansPrix.map((c) => c.libelle).join(', ')}.`),
      sansDonateur.length > 0 && el('p', { class: 'discret' }, `Offerts par personne pour l’instant : ${sansDonateur.map((c) => c.libelle).join(', ')}.`),
    ];
  };

  const aFaire = (evenement, cadeaux) => {
    const t = totauxEvenement(evenement, cadeaux);
    const taches = [
      ...cadeaux.filter((c) => !c.payeurId).map((c) => el('li', {}, `À acheter : ${c.libelle} (${noms(c.beneficiaires)})`)),
      ...evenement.beneficiaires.filter((b) => !t.parBeneficiaire[b].nombre && !t.parBeneficiaire[b].communs)
        .map((b) => el('li', {}, `Sans cadeau : ${nom(b)}`)),
    ];
    if (suivi.reglements) {
      taches.push(...dettes(cadeaux, suivi.reglements, parentsDe(ctx.etat.roles)).map((d) => el('li', {},
        `À rembourser : ${phraseDette(d, nom)} `,
        el('a', { href: `#/evenements/${evenement.id}/depenses` }, 'voir'))));
    }
    return [
      taches.length > 0 && el('ul', { class: 'carte taches' }, taches),
      !suivi.reglements && el('p', { class: 'discret' }, 'Chargement des remboursements…'),
      suivi.reglements && !taches.length && el('p', { class: 'discret' }, 'Tout est prêt.'),
    ];
  };

  const dessiner = () => {
    const { evenements } = ctx.etat;
    // « sv-SE » donne la date du jour au format AAAA-MM-JJ, à l'heure de l'appareil.
    const evenement = evenements.find((e) => e.id === id)
      ?? evenementParDefaut(evenements, new Date().toLocaleDateString('sv-SE'));
    const titre = el('h1', {}, 'Tableau de bord');
    if (!evenement) {
      page.replaceChildren(el('div', { class: 'titre' }, titre),
        el('p', { class: 'discret' }, 'Aucun événement pour le moment.'),
        el('a', { href: '#/evenements' }, 'Aller aux événements'));
      return;
    }
    suivreReglements(evenement.id);

    const cadeaux = ctx.etat.cadeaux.filter((c) => c.evenementId === evenement.id);
    const d = depenses(cadeaux);
    const probleme = problemeRoles(ctx.etat.roles, ctx.etat.membres);
    const avaitLeFocus = page.querySelector('select') === document.activeElement;

    const choix = el('select', {
      class: 'filtre', 'aria-label': 'Événement',
      onchange: (e) => ctx.naviguer(`#/tableau/${e.target.value}`),
    }, [...evenements].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.nom.localeCompare(b.nom, 'fr'))
      .map((e) => el('option', { value: e.id }, e.nom)));
    choix.value = evenement.id;

    page.replaceChildren(...[
      el('div', { class: 'titre' }, titre, choix),
      evenement.date && el('p', { class: 'discret' }, dateFr(evenement.date)),
      probleme && el('p', { class: 'alerte' }, probleme),
      el('div', { class: 'chiffres' },
        chiffre('Total', formatEuros(totauxEvenement(evenement, cadeaux).total)),
        chiffre('Acheté', formatEuros(d.achete)),
        chiffre('À acheter', formatEuros(d.aAcheter.total), d.aAcheter.sansPrix > 0 && `+ ${d.aAcheter.sansPrix} sans prix`),
        chiffre('Cadeaux', String(cadeaux.length))),
      el('h2', {}, 'Qui offre à qui'),
      el('div', {}, tableau(evenement, cadeaux)),
      el('h2', {}, 'À faire'),
      el('div', {}, aFaire(evenement, cadeaux)),
    ].filter(Boolean));
    if (avaitLeFocus) choix.focus();
  };

  const arret = suivre(ctx, dessiner);
  return () => { arret(); suivi.arret(); };
}
