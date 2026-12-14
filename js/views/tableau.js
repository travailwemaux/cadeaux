import { el, choisir, zoneErreur, messageErreur } from '../dom.js';
import { formatEuros } from '../domain.js';
import { construireTableau, deposer, besoinChoix, lireGlisse } from '../tableau.js';
import { suivre, prenomDe, nomDe, pret, trierParPrenom } from './commun.js';
import { enteteEvenement, vignette } from './elements.js';

const TYPE = 'application/x-cadeau';
const FILTRES = [
  ['a-placer', 'À placer'], ['tous', 'Tous'], ['achetes', 'Achetés'], ['a-acheter', 'À acheter'],
];

const somme = ({ total, sansPrix }) => [
  formatEuros(total),
  sansPrix > 0 && el('div', { class: 'discret' }, `+ ${sansPrix} sans prix`),
];

export function afficher(racine, ctx, { id }) {
  let liste = null;
  let filtre = 'a-placer';
  const erreur = zoneErreur();
  const information = el('p', { class: 'discret', role: 'status' });

  const evenementCourant = () => ctx.etat.evenements.find((e) => e.id === id);

  const appliquer = async ({ cadeauId, source }, cible) => {
    erreur.textContent = '';
    information.textContent = '';
    // On relit la liste à chaque étape : le cadeau a pu être modifié ou supprimé ailleurs.
    const courant = () => liste?.find((c) => c.id === cadeauId);
    let cadeau = courant();
    if (!cadeau) return;
    let mode = 'deplacer';
    if (besoinChoix(cadeau, cible)) {
      mode = await choisir(`Déplacer « ${cadeau.libelle} » vers ${prenomDe(ctx, cible.participantId)}, ou le partager ?`,
        [['deplacer', 'Déplacer'], ['partager', 'Partager']]);
      cadeau = courant();
      if (!mode || !cadeau) return;
    }
    const evenement = evenementCourant();
    if (!evenement) return;
    const nouveau = deposer(cadeau, evenement, source, cible, mode);
    if (nouveau === cadeau) return;
    if (cadeau.parts && !nouveau.parts) information.textContent = `« ${cadeau.libelle} » : les parts sont redevenues égales.`;
    const cites = [...nouveau.enfants, ...nouveau.participants];
    const aMarquer = ctx.etat.membres.filter((m) => !m.reference && cites.includes(m.id)).map((m) => m.id);
    try {
      await ctx.depot.enregistrerCadeau(cadeau.id, nouveau, aMarquer);
    } catch (e) {
      erreur.textContent = messageErreur(e);
    }
  };

  // Zone qui accepte une carte ; tout autre contenu glissé est ignoré.
  const recevoir = (noeud, cible) => {
    noeud.addEventListener('dragover', (e) => {
      if (!e.dataTransfer.types.includes(TYPE)) return;
      e.preventDefault();
      noeud.classList.add('survol');
    });
    noeud.addEventListener('dragleave', (e) => {
      if (!noeud.contains(e.relatedTarget)) noeud.classList.remove('survol');
    });
    noeud.addEventListener('drop', (e) => {
      noeud.classList.remove('survol');
      const glisse = lireGlisse(e.dataTransfer.getData(TYPE));
      if (!glisse) return;
      e.preventDefault();
      appliquer(glisse, cible);
    });
    return noeud;
  };

  const carte = (cadeau, source, detail, montant) => {
    const image = vignette(cadeau.imageUrl);
    image.setAttribute('draggable', 'false');
    const noeud = el('a', { class: 'carte mini', draggable: 'true', href: `#/e/${id}/cadeau/${cadeau.id}` },
      image,
      el('span', { class: 'texte' }, el('strong', {}, cadeau.libelle), detail && el('div', { class: 'discret' }, detail)),
      el('span', { class: 'prix' }, montant === null ? 'sans prix' : formatEuros(montant)));
    noeud.addEventListener('dragstart', (e) => {
      e.dataTransfer.clearData();
      e.dataTransfer.setData(TYPE, JSON.stringify({ cadeauId: cadeau.id, source }));
      e.dataTransfer.effectAllowed = 'move';
    });
    return noeud;
  };

  const panneau = (aPlacer) => {
    const choix = el('select', { 'aria-label': 'Cadeaux affichés' },
      FILTRES.map(([v, libelle]) => el('option', { value: v }, libelle)));
    choix.value = filtre;
    choix.addEventListener('change', () => { filtre = choix.value; dessiner(); });
    const visibles = liste.filter((c) => ({
      'a-placer': aPlacer.includes(c.id), tous: true, achetes: Boolean(c.payeurId), 'a-acheter': !c.payeurId,
    })[filtre]).sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));
    return recevoir(el('aside', { class: 'liste-cadeaux' },
      el('a', { class: 'bouton', href: `#/e/${id}/cadeau/nouveau` }, '+ Nouveau cadeau'),
      choix,
      visibles.length
        ? visibles.map((c) => carte(c, null,
          c.payeurId ? `Payé par ${nomDe(ctx, c.payeurId)}` : 'À acheter', c.prixCentimes))
        : el('p', { class: 'discret' }, 'Aucun cadeau ici.')), null);
  };

  const dessiner = () => {
    if (!pret(ctx)) return;
    const evenement = evenementCourant();
    if (!evenement) { ctx.naviguer('#/'); return; }
    if (liste === null) {
      racine.replaceChildren(enteteEvenement(evenement, 'tableau'),
        el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
      return;
    }
    const membres = trierParPrenom(ctx.etat.membres);
    const colonnes = membres.filter((m) => evenement.participants.includes(m.id));
    const ordre = membres.filter((m) => evenement.enfants.includes(m.id)).map((m) => m.id);
    const t = construireTableau({ ...evenement, enfants: ordre }, liste);
    const parId = new Map(liste.map((c) => [c.id, c]));

    const cellule = (ligne, participant) => {
      const { cartes, total, sansPrix } = ligne.cellules[participant.id];
      return recevoir(el('td', {},
        cartes.map(({ cadeauId, montant }) => {
          const cadeau = parId.get(cadeauId);
          const detail = [
            ligne.id === 'commun' && cadeau.enfants.map((e) => prenomDe(ctx, e)).join(', '),
            cadeau.participants.length > 1 && 'partagé',
          ].filter(Boolean).join(' · ');
          return carte(cadeau, { ligne: ligne.id, participantId: participant.id }, detail, montant);
        }),
        cartes.length > 0 && el('div', { class: 'somme' }, somme({ total, sansPrix }))),
      { ligne: ligne.id, participantId: participant.id });
    };

    const tableau = el('table', {},
      el('thead', {}, el('tr', {},
        el('th', {}),
        colonnes.map((p) => el('th', { scope: 'col' }, p.prenom)),
        el('th', { class: 'total', scope: 'col' }, 'Total'))),
      el('tbody', {},
        t.lignes.map((ligne) => el('tr', {},
          el('th', { scope: 'row' }, ligne.id === 'commun' ? 'Commun' : prenomDe(ctx, ligne.id)),
          colonnes.map((p) => cellule(ligne, p)),
          el('td', { class: 'total somme' }, somme(ligne)))),
        el('tr', {},
          el('th', { scope: 'row' }, 'Total'),
          colonnes.map((p) => el('td', { class: 'somme' }, somme(t.colonnes[p.id]))),
          el('td', { class: 'total somme' }, somme(t)))));

    const parEnfant = ordre.map((e) => {
      const enfant = t.parEnfant[e];
      const detail = colonnes.filter((p) => enfant.parParticipant[p.id] !== undefined)
        .map((p) => `${p.prenom} ${formatEuros(enfant.parParticipant[p.id])}`).join(' · ');
      return el('div', { class: 'carte' },
        el('span', { class: 'texte' }, el('strong', {}, prenomDe(ctx, e)), el('div', { class: 'discret' }, detail)),
        el('span', { class: 'prix' }, somme(enfant)));
    });

    racine.replaceChildren(
      enteteEvenement(evenement, 'tableau'),
      erreur,
      information,
      el('div', { class: 'plan' },
        panneau(t.aPlacer),
        el('div', {},
          colonnes.length && ordre.length
            ? el('div', { class: 'defilant' }, tableau)
            : el('p', { class: 'alerte' }, 'Ajoutez des enfants et des participants avec le bouton « Modifier ».'),
          el('h2', {}, 'Total par enfant (cadeaux communs compris)'),
          el('div', { class: 'etroit' }, parEnfant))));
  };

  const arretCadeaux = ctx.depot.observerCadeaux(id, (c) => { liste = c; dessiner(); }, ctx.signalerErreur);
  const arretListes = suivre(ctx, dessiner);
  return () => { arretCadeaux(); arretListes(); };
}
