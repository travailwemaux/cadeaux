// Aides partagées par les écrans.

export const trierParPrenom = (membres) => [...membres].sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'));

export const pret = (ctx) => Boolean(ctx.etat.membres && ctx.etat.evenements && ctx.etat.roles);

// Appelle « dessiner » maintenant puis à chaque changement, une fois les listes chargées.
export function suivre(ctx, dessiner) {
  const tenter = () => { if (pret(ctx)) dessiner(); };
  const arret = ctx.surChangement(tenter);
  tenter();
  return arret;
}
