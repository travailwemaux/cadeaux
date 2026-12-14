// Aides partagées par les écrans.

export const trierParPrenom = (membres) => [...membres].sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'));

export const pret = (ctx) => Object.values(ctx.etat).every(Boolean);

export const prenomDe = (ctx, id) => ctx.etat.membres?.find((m) => m.id === id)?.prenom ?? '?';

export const dateFr = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { dateStyle: 'long' });

// Appelle « dessiner » maintenant puis à chaque changement, une fois les listes chargées.
export function suivre(ctx, dessiner) {
  const tenter = () => { if (pret(ctx)) dessiner(); };
  const arret = ctx.surChangement(tenter);
  tenter();
  return arret;
}
