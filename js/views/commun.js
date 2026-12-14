// Aides partagées par les écrans.
import { COMMUN } from '../domain.js';

export const prenomDe = (ctx, id) => ctx.etat.membres?.find((m) => m.id === id)?.prenom ?? '?';

export const nomDe = (ctx, id) => (id === COMMUN ? 'Compte commun' : prenomDe(ctx, id));

export const trierParPrenom = (membres) => [...membres].sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'));

export const pret = (ctx) => Boolean(ctx.etat.membres && ctx.etat.evenements && ctx.etat.roles);

// Appelle « dessiner » maintenant puis à chaque changement, une fois les listes chargées.
export function suivre(ctx, dessiner) {
  const tenter = () => { if (pret(ctx)) dessiner(); };
  const arret = ctx.surChangement(tenter);
  tenter();
  return arret;
}

// Pour les formulaires : dessine une seule fois, pour ne pas effacer la saisie.
export function quandPret(ctx, dessiner) {
  let fait = false;
  let arret = () => {};
  const tenter = () => {
    if (fait || !pret(ctx)) return;
    fait = true;
    arret();
    dessiner();
  };
  arret = ctx.surChangement(tenter);
  tenter();
  return () => { fait = true; arret(); };
}
