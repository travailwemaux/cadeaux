// Page d'un événement : les cadeaux en cartes, rangés par personne qui reçoit.
import { el } from '../dom.js';
import { COMMUN, formatEuros, problemeRoles } from '../domain.js';
import { totauxEvenement } from '../totaux.js';
import { suivre, prenomDe, dateFr } from './commun.js';
import { rond } from './portrait.js';
import { carte } from './carte.js';
import { ouvrirFenetreEvenement } from './evenement-fenetre.js';
import { ouvrirAjout } from './cadeau-ajout.js';
import { ouvrirFenetreCadeau } from './cadeau-fenetre.js';

const sansPrix = ({ sansPrix: n }) => (n ? ` + ${n} sans prix` : '');
const montant = (compte) => `${formatEuros(compte.total)}${sansPrix(compte)}`;
const compter = ({ nombre, communs }) => `${nombre} cadeau${nombre > 1 ? 'x' : ''}`
  + (communs ? ` + ${communs} commun${communs > 1 ? 's' : ''}` : '');

export function afficher(racine, ctx, { id }) {
  const page = el('div', {}, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  racine.append(page);
  const membre = (i) => ctx.etat.membres.find((m) => m.id === i) ?? { id: i, prenom: '?' };

  const carteCadeau = (evenement, cadeau, commun) => carte(cadeau, {
    onclick: () => ouvrirFenetreCadeau(ctx, evenement, cadeau),
    pied: [
      commun && el('span', { class: 'discret pour' }, `Pour : ${cadeau.beneficiaires.map((b) => prenomDe(ctx, b)).join(', ')}`),
      cadeau.donateurs.length
        ? el('span', { class: 'ronds', 'aria-label': `De la part de ${cadeau.donateurs.map((d) => prenomDe(ctx, d)).join(', ')}` },
          cadeau.donateurs.map((d) => rond(membre(d), 'mini')))
        : el('span', { class: 'discret' }, 'Personne pour l’instant'),
      el('span', { class: `etat ${cadeau.payeurId ? 'achete' : 'a-acheter'}` }, cadeau.payeurId ? 'Acheté' : 'À acheter'),
    ],
  });

  return suivre(ctx, () => {
    const evenement = ctx.etat.evenements.find((e) => e.id === id);
    if (!evenement) {
      page.replaceChildren(el('p', {}, 'Cet événement n’existe plus.'),
        el('a', { href: '#/evenements' }, 'Retour aux événements'));
      return;
    }
    const cadeaux = ctx.etat.cadeaux.filter((c) => c.evenementId === id);
    const parId = new Map(cadeaux.map((c) => [c.id, c]));
    const t = totauxEvenement(evenement, cadeaux);
    const probleme = problemeRoles(ctx.etat.roles, ctx.etat.membres);

    const donateurs = Object.entries(t.parDonateur).filter(([, c]) => c.total || c.sansPrix)
      .map(([d, c]) => `${prenomDe(ctx, d)} ${montant(c)}`);
    if (t.sansDonateur.total || t.sansDonateur.sansPrix) donateurs.push(`Sans donateur ${montant(t.sansDonateur)}`);

    const section = ({ id: qui, cadeaux: ids }) => {
      const commun = qui === COMMUN;
      const compte = !commun && t.parBeneficiaire[qui];
      return el('section', {},
        el('h2', { class: 'personne' },
          !commun && rond(membre(qui), 'petit'),
          commun ? 'Commun' : prenomDe(ctx, qui),
          compte && el('small', {}, `${compter(compte)} · ${montant(compte)}`)),
        el('div', { class: 'grille' },
          ids.map((c) => carteCadeau(evenement, parId.get(c), commun)),
          el('button', {
            type: 'button', class: 'ajout', onclick: () => ouvrirAjout(ctx, evenement, qui),
          }, commun ? '+ Ajouter un cadeau commun' : `+ Ajouter un cadeau pour ${prenomDe(ctx, qui)}`)));
    };

    page.replaceChildren(...[
      el('div', { class: 'titre' },
        el('div', {}, el('h1', {}, evenement.nom), evenement.date && el('span', { class: 'discret' }, dateFr(evenement.date))),
        el('button', { type: 'button', class: 'secondaire', onclick: () => ouvrirFenetreEvenement(ctx, evenement) }, 'Modifier')),
      el('div', { class: 'onglets' },
        el('span', { class: 'actif' }, 'Cadeaux'),
        el('span', {}, 'Dépenses et remboursements ', el('small', {}, 'bientôt'))),
      probleme && el('p', { class: 'alerte' }, probleme),
      el('p', { class: 'resume' }, el('strong', {}, `Total ${montant(t)}`),
        donateurs.length > 0 && ` · De : ${donateurs.join(' · ')}`),
      ...t.sections.map(section),
    ].filter(Boolean));
  });
}
