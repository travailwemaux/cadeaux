import { el } from '../dom.js';
import { formatEuros } from '../domain.js';
import { suivre, prenomDe, nomDe, pret } from './commun.js';
import { enteteEvenement, vignette } from './elements.js';

export function afficher(racine, ctx, { id }) {
  let liste = null;

  const carte = (c) => el('a', { class: 'carte', href: `#/e/${id}/cadeau/${c.id}` },
    vignette(c.imageUrl),
    el('span', { class: 'texte' },
      el('strong', {}, c.libelle),
      el('div', { class: 'discret' }, [
        c.payeurId ? `Payé par ${nomDe(ctx, c.payeurId)}` : 'À acheter',
        c.enfants.length && `pour ${c.enfants.map((e) => prenomDe(ctx, e)).join(', ')}`,
        c.participants.length && `offert par ${c.participants.map((p) => prenomDe(ctx, p)).join(', ')}`,
      ].filter(Boolean).join(' · '))),
    el('span', { class: 'prix' }, c.prixCentimes ? formatEuros(c.prixCentimes) : 'à acheter'));

  const dessiner = () => {
    if (!pret(ctx)) return;
    const evenement = ctx.etat.evenements.find((e) => e.id === id);
    if (!evenement) { ctx.naviguer('#/'); return; }
    let contenu;
    if (liste === null) contenu = [el('p', { class: 'discret' }, 'Chargement… Vérifiez la connexion si rien n’apparaît.')];
    else if (liste.length === 0) contenu = [el('p', { class: 'discret' }, 'Aucun cadeau pour le moment.')];
    else contenu = [...liste].sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr')).map(carte);
    racine.replaceChildren(
      enteteEvenement(evenement),
      ...contenu,
      el('a', { class: 'bouton large etroit', href: `#/e/${id}/cadeau/nouveau` }, '+ Cadeau'));
  };

  const arretCadeaux = ctx.depot.observerCadeaux(id, (c) => { liste = c; dessiner(); }, ctx.signalerErreur);
  const arretListes = suivre(ctx, dessiner);
  return () => { arretCadeaux(); arretListes(); };
}
