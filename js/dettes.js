// Qui doit quoi à qui, et où est passé l'argent. Sans DOM ni Firebase.
import { COMMUN, partsDe, formatEuros } from './domain.js';

// Ce que chaque part d'un cadeau acheté fait devoir : [qui doit, au payeur, combien].
function partsDues(cadeau, parents) {
  const { payeurId } = cadeau;
  const parts = payeurId && partsDe(cadeau);
  if (!parts) return [];
  // L'argent du compte commun est celui des parents : leur part est déjà payée.
  return Object.entries(parts)
    .filter(([id]) => (payeurId === COMMUN ? !parents.includes(id) : id !== payeurId))
    .map(([id, part]) => [id, payeurId, part]);
}

// Les cadeaux qui font la somme d'une dette, ceux déjà remboursés mis de côté.
export function detailDette({ deId, aId, montantCentimes }, cadeaux, reglements, parents) {
  const reste = new Map();
  const ajouter = (cadeauId, montant) => reste.set(cadeauId, (reste.get(cadeauId) ?? 0) + montant);
  const sens = (de, a) => (de === deId && a === aId ? 1 : de === aId && a === deId ? -1 : 0);
  for (const cadeau of cadeaux) {
    for (const [de, a, part] of partsDues(cadeau, parents)) {
      if (sens(de, a)) ajouter(cadeau.id, sens(de, a) * part);
    }
  }
  for (const r of reglements) {
    const signe = sens(r.deId, r.aId);
    if (signe) for (const l of r.lignes ?? []) ajouter(l.cadeauId, -signe * l.montantCentimes);
  }
  const lignes = [...reste]
    .filter(([, montant]) => montant !== 0)
    .map(([cadeauId, montant]) => ({ cadeauId, montantCentimes: montant }));
  // Non nul seulement avec un remboursement enregistré sans la liste de ses cadeaux.
  const ajustementCentimes = lignes.reduce((total, l) => total - l.montantCentimes, montantCentimes);
  return { lignes, ajustementCentimes };
}

export function dettes(cadeaux, reglements, parents) {
  const paires = new Map(); // « [a,b] » avec a < b ; positif : a doit à b
  const ajouter = (deId, aId, montant) => {
    const [a, b, signe] = deId < aId ? [deId, aId, 1] : [aId, deId, -1];
    const cle = JSON.stringify([a, b]);
    paires.set(cle, (paires.get(cle) ?? 0) + signe * montant);
  };
  for (const cadeau of cadeaux) {
    for (const [de, a, part] of partsDues(cadeau, parents)) ajouter(de, a, part);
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

// On rembourse la somme affichée, rien d'autre : elle ne doit pas avoir changé entre-temps.
export function validerReglement(montantCentimes, duCentimes) {
  if (montantCentimes === duCentimes) return [];
  return [duCentimes
    ? `La somme due a changé (${formatEuros(duCentimes)}) : vérifiez, puis recommencez.`
    : 'Cette somme est déjà remboursée.'];
}

export const debiteur = (id, prenom) => (id === COMMUN ? 'Le compte commun' : prenom(id));
export const aQui = (id, prenom) => (id === COMMUN ? 'au compte commun' : `à ${prenom(id)}`);

export function phraseDette({ deId, aId, montantCentimes }, prenom) {
  return `${debiteur(deId, prenom)} doit ${formatEuros(montantCentimes)} ${aQui(aId, prenom)}`;
}
