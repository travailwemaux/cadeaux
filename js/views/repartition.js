// Onglet « Répartition » d'un événement : qui offre quel cadeau à qui.
import { el } from '../dom.js';
import { formatEuros } from '../domain.js';
import { repartition } from '../totaux.js';
import { suivre, prenomDe } from './commun.js';
import { carte } from './carte.js';
import { enteteEvenement, evenementAbsent } from './entete-evenement.js';
import { ouvrirFenetreCadeau } from './cadeau-fenetre.js';

export function afficher(racine, ctx, { id }) {
  const page = el('div', {}, el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.'));
  racine.append(page);
  const nom = (i) => prenomDe(ctx, i);
  const parPrenom = (a, b) => nom(a).localeCompare(nom(b), 'fr');

  const tableau = (evenement, cadeaux) => {
    if (!cadeaux.length) return el('p', { class: 'discret' }, 'Aucun cadeau pour le moment.');
    const t = repartition(evenement, cadeaux);
    const parId = new Map(cadeaux.map((c) => [c.id, c]));
    const colonnes = [...t.donateurs].sort(parPrenom);

    // La carte des cadeaux, en petit : le prix affiché est la part du donateur pour cette personne.
    const vignette = ({ id: cadeauId, montant }) => {
      const cadeau = parId.get(cadeauId);
      const mentions = [cadeau.donateurs.length > 1 && 'à plusieurs', cadeau.beneficiaires.length > 1 && 'commun']
        .filter(Boolean);
      const noeud = carte({ libelle: cadeau.libelle, prixCentimes: montant, imageUrl: cadeau.imageUrl }, {
        onclick: () => ouvrirFenetreCadeau(ctx, evenement, cadeau),
        pied: [
          mentions.length > 0 && el('small', { class: 'discret' }, mentions.join(' · ')),
          el('span', { class: `etat ${cadeau.payeurId ? 'achete' : 'a-acheter'}` }, cadeau.payeurId ? 'Acheté' : 'À acheter'),
        ],
      });
      noeud.classList.add('compacte');
      return noeud;
    };
    const cellule = (liste) => el('td', {}, liste.length ? liste.map(vignette) : '—');

    return el('div', { class: 'carte defilant large', tabindex: '0', role: 'region', 'aria-label': 'Répartition des cadeaux' },
      el('table', { class: 'repartition' },
        el('thead', {}, el('tr', {}, el('td', {}),
          colonnes.map((d) => el('th', { scope: 'col' }, nom(d))),
          t.avecSansDonateur && el('th', { scope: 'col' }, 'Personne'))),
        el('tbody', {}, [...t.lignes].sort((a, b) => parPrenom(a.id, b.id)).map((l) => el('tr', {},
          el('th', { scope: 'row' }, nom(l.id)),
          colonnes.map((d) => cellule(l.cases[d])),
          t.avecSansDonateur && cellule(l.sansDonateur))))));
  };

  return suivre(ctx, () => {
    const evenement = ctx.etat.evenements.find((e) => e.id === id);
    if (!evenement) {
      page.replaceChildren(...evenementAbsent());
      return;
    }
    const cadeaux = ctx.etat.cadeaux.filter((c) => c.evenementId === id)
      .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));
    // Le tableau reste où l'on l'avait fait défiler quand il se redessine.
    const defilement = page.querySelector('.defilant')?.scrollLeft ?? 0;
    page.replaceChildren(...enteteEvenement(ctx, evenement, 'repartition'), tableau(evenement, cadeaux));
    const cadre = page.querySelector('.defilant');
    if (cadre) cadre.scrollLeft = defilement;
  });
}
