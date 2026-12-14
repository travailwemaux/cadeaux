// Tableau enfants × participants : matrice, totaux et gestes. Sans DOM ni Firebase.
import { COMMUN, partsDe } from './domain.js';

// Partage les parts d'un cadeau commun entre les enfants. Les centimes de chaque participant
// sont placés bout à bout, puis distribués à tour de rôle : lignes et colonnes concordent.
export function repartir(parts, enfants) {
  const ids = [...enfants].sort();
  const n = ids.length;
  const resultat = Object.fromEntries(ids.map((e) => [e, {}]));
  let debut = 0;
  for (const participant of Object.keys(parts).sort()) {
    const fin = debut + parts[participant];
    ids.forEach((enfant, i) => {
      resultat[enfant][participant] = Math.floor((fin + n - 1 - i) / n) - Math.floor((debut + n - 1 - i) / n);
    });
    debut = fin;
  }
  return resultat;
}

const compteur = () => ({ total: 0, sansPrix: 0 });
const ajouter = (cible, montant) => {
  if (montant === null) cible.sansPrix += 1;
  else cible.total += montant;
};

export function construireTableau(evenement, cadeaux) {
  const { enfants, participants } = evenement;
  const idsLignes = enfants.length > 1 ? [...enfants, COMMUN] : [...enfants];
  const lignes = idsLignes.map((id) => ({
    id,
    cellules: Object.fromEntries(participants.map((p) => [p, { cartes: [], ...compteur() }])),
    ...compteur(),
  }));
  const colonnes = Object.fromEntries(participants.map((p) => [p, compteur()]));
  const parEnfant = Object.fromEntries(enfants.map((e) => [e, { ...compteur(), parParticipant: {} }]));
  const general = compteur();
  const aPlacer = [];

  for (const cadeau of cadeaux) {
    const place = cadeau.enfants.length > 0 && cadeau.participants.length > 0
      && cadeau.enfants.every((e) => enfants.includes(e))
      && cadeau.participants.every((p) => participants.includes(p));
    if (!place) { aPlacer.push(cadeau.id); continue; }

    const parts = partsDe(cadeau);
    const ligne = lignes.find((l) => l.id === (cadeau.enfants.length > 1 ? COMMUN : cadeau.enfants[0]));
    for (const p of cadeau.participants) {
      const montant = parts ? parts[p] : null;
      ligne.cellules[p].cartes.push({ cadeauId: cadeau.id, montant });
      for (const cible of [ligne.cellules[p], ligne, colonnes[p]]) ajouter(cible, montant);
    }
    // Le total général compte un cadeau sans prix une seule fois.
    ajouter(general, parts ? cadeau.prixCentimes : null);

    const partages = parts && repartir(parts, cadeau.enfants);
    for (const e of cadeau.enfants) {
      if (!partages) { parEnfant[e].sansPrix += 1; continue; }
      for (const [p, montant] of Object.entries(partages[e])) {
        parEnfant[e].total += montant;
        parEnfant[e].parParticipant[p] = (parEnfant[e].parParticipant[p] ?? 0) + montant;
      }
    }
  }
  return { lignes, colonnes, parEnfant, aPlacer, ...general };
}
