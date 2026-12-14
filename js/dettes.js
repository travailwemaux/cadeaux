// Qui doit quoi à qui, et où est passé l'argent. Sans DOM ni Firebase.
import { COMMUN, partsDe, formatEuros } from './domain.js';

export function dettes(cadeaux, reglements, parents) {
  const paires = new Map(); // « [a,b] » avec a < b ; positif : a doit à b
  const ajouter = (deId, aId, montant) => {
    const [a, b, signe] = deId < aId ? [deId, aId, 1] : [aId, deId, -1];
    const cle = JSON.stringify([a, b]);
    paires.set(cle, (paires.get(cle) ?? 0) + signe * montant);
  };
  for (const cadeau of cadeaux) {
    const { payeurId } = cadeau;
    const parts = payeurId && partsDe(cadeau);
    if (!parts) continue;
    for (const [id, part] of Object.entries(parts)) {
      // L'argent du compte commun est celui des parents : leur part est déjà payée.
      if (payeurId === COMMUN ? !parents.includes(id) : id !== payeurId) ajouter(id, payeurId, part);
    }
  }
  for (const { deId, aId, montantCentimes } of reglements) ajouter(aId, deId, montantCentimes);

  return [...paires]
    .filter(([, montant]) => montant !== 0)
    .map(([cle, montant]) => {
      const [a, b] = JSON.parse(cle);
      return montant > 0
        ? { deId: a, aId: b, montantCentimes: montant }
        : { deId: b, aId: a, montantCentimes: -montant };
    })
    .sort((x, y) => x.deId.localeCompare(y.deId) || x.aId.localeCompare(y.aId));
}

export function depenses(cadeaux) {
  let achete = 0;
  const aAcheter = { total: 0, sansPrix: 0 };
  const parPayeur = {};
  const nonAttribues = [];
  for (const { id, prixCentimes, payeurId, beneficiaires, donateurs } of cadeaux) {
    if (payeurId) {
      achete += prixCentimes ?? 0;
      parPayeur[payeurId] = (parPayeur[payeurId] ?? 0) + (prixCentimes ?? 0);
      if (!beneficiaires.length || !donateurs.length) nonAttribues.push(id);
    } else if (prixCentimes) aAcheter.total += prixCentimes;
    else aAcheter.sansPrix += 1;
  }
  return { achete, aAcheter, parPayeur, nonAttribues };
}

export function validerReglement(montantCentimes, duCentimes) {
  if (!montantCentimes || montantCentimes <= 0) return ['Indiquez le montant remboursé.'];
  if (montantCentimes > duCentimes) return [`Le montant dépasse ce qui est dû (${formatEuros(duCentimes)}).`];
  return [];
}

export const debiteur = (id, prenom) => (id === COMMUN ? 'Le compte commun' : prenom(id));
export const aQui = (id, prenom) => (id === COMMUN ? 'au compte commun' : `à ${prenom(id)}`);

export function phraseDette({ deId, aId, montantCentimes }, prenom) {
  return `${debiteur(deId, prenom)} doit ${formatEuros(montantCentimes)} ${aQui(aId, prenom)}`;
}
