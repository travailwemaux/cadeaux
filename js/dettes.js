// Qui doit quoi à qui, et où est passé l'argent. Sans DOM ni Firebase.
import { COMMUN, partsDe, formatEuros } from './domain.js';

// Les parts d'un cadeau acheté que quelqu'un doit au payeur, remboursées ou non.
// « date » : le jour où la part a été cochée remboursée sur la fiche du cadeau, sinon null.
export function partsARembourser(cadeau, parents) {
  const { payeurId } = cadeau;
  const parts = payeurId && partsDe(cadeau);
  if (!parts) return [];
  // L'argent du compte commun est celui des parents : leur part est déjà payée.
  return Object.entries(parts)
    .filter(([id]) => (payeurId === COMMUN ? !parents.includes(id) : id !== payeurId))
    .map(([id, montantCentimes]) => ({ id, payeurId, montantCentimes, date: cadeau.rembourses?.[id] ?? null }));
}

// Ce que chaque part encore due fait devoir : [qui doit, au payeur, combien].
const partsDues = (cadeau, parents) => partsARembourser(cadeau, parents)
  .filter((p) => !p.date)
  .map((p) => [p.id, p.payeurId, p.montantCentimes]);

// Un bloc par paire de personnes, avec une ligne par part de cadeau, remboursée (cochée) ou non.
// « montantCentimes » : ce qui reste dû, après les parts cochées ; « solde » : plus rien à traiter.
export function blocsRemboursement(cadeaux, reglements, parents) {
  const paires = new Map(); // clé « [a,b] », a < b ; les montants positifs sont dus par a à b
  const paire = (x, y) => {
    const cle = JSON.stringify(x < y ? [x, y] : [y, x]);
    if (!paires.has(cle)) paires.set(cle, { lignes: [], toutes: 0, reste: 0 });
    return [paires.get(cle), x < y ? 1 : -1];
  };
  for (const cadeau of cadeaux) {
    for (const p of partsARembourser(cadeau, parents)) {
      const [bloc, signe] = paire(p.id, p.payeurId);
      bloc.lignes.push({
        cadeauId: cadeau.id, deId: p.id, aId: p.payeurId, montantCentimes: p.montantCentimes, rembourse: Boolean(p.date),
      });
      bloc.toutes += signe * p.montantCentimes;
      if (!p.date) bloc.reste += signe * p.montantCentimes;
    }
  }
  // Anciens remboursements, enregistrés par paire : ils viennent en déduction.
  for (const r of reglements) {
    const [bloc, signe] = paire(r.aId, r.deId);
    bloc.reste += signe * r.montantCentimes;
  }
  const dirige = (somme, [a, b]) => (somme > 0 ? [a, b] : [b, a]);
  return [...paires]
    .filter(([, bloc]) => bloc.lignes.length)
    .map(([cle, { lignes, toutes, reste }]) => {
      const ids = JSON.parse(cle);
      const [deId, aId] = dirige(reste || toutes || 1, ids);
      return {
        deId, aId, montantCentimes: Math.abs(reste || toutes), solde: reste === 0,
        lignes: lignes.sort((x, y) => x.cadeauId.localeCompare(y.cadeauId)),
      };
    })
    .sort((x, y) => x.solde - y.solde || x.deId.localeCompare(y.deId) || x.aId.localeCompare(y.aId));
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

export const debiteur = (id, prenom) => (id === COMMUN ? 'Le compte commun' : prenom(id));
export const aQui = (id, prenom) => (id === COMMUN ? 'au compte commun' : `à ${prenom(id)}`);

export function phraseDette({ deId, aId, montantCentimes }, prenom) {
  return `${debiteur(deId, prenom)} doit ${formatEuros(montantCentimes)} ${aQui(aId, prenom)}`;
}
