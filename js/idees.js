// Réserve d'idées : une idée est « retenue » tant qu'un cadeau en est issu. Sans DOM ni Firebase.

export const cadeauRetenant = (ideeId, cadeaux) => cadeaux.find((c) => c.ideeId === ideeId) ?? null;

// Les idées du membre, puis les cadeaux « à offrir » : achetés, mais sans destinataire.
export const ideesDisponibles = (idees, cadeaux, membreId) => idees
  .filter((i) => (i.membreId === membreId || !i.membreId) && !cadeauRetenant(i.id, cadeaux))
  .sort((a, b) => Boolean(b.membreId) - Boolean(a.membreId) || a.libelle.localeCompare(b.libelle, 'fr'));

// Sous quel nom ranger une idée ; « '' » tant qu'un cadeau à offrir n'est pas attribué.
export const destinataire = (idee, cadeaux) => idee.membreId
  || cadeauRetenant(idee.id, cadeaux)?.beneficiaires[0] || '';

export const cadeauDepuisIdee = (idee, evenementId, membreId) => ({
  evenementId,
  libelle: idee.libelle,
  prixCentimes: idee.prixCentimes ?? null,
  imageUrl: idee.imageUrl ?? null,
  payeurId: idee.payeurId ?? null,
  beneficiaires: [idee.membreId || membreId],
  donateurs: [],
  parts: null,
  ideeId: idee.id,
});
