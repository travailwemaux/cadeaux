// Réserve d'idées : une idée est « retenue » tant qu'un cadeau en est issu. Sans DOM ni Firebase.

export const cadeauRetenant = (ideeId, cadeaux) => cadeaux.find((c) => c.ideeId === ideeId) ?? null;

export const ideesDisponibles = (idees, cadeaux, membreId) => idees
  .filter((i) => i.membreId === membreId && !cadeauRetenant(i.id, cadeaux))
  .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));

export const cadeauDepuisIdee = (idee, evenementId) => ({
  evenementId,
  libelle: idee.libelle,
  prixCentimes: idee.prixCentimes ?? null,
  imageUrl: idee.imageUrl ?? null,
  payeurId: idee.payeurId ?? null,
  beneficiaires: [idee.membreId],
  donateurs: [],
  parts: null,
  ideeId: idee.id,
});
