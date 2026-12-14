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
      for (const cible of [ligne.cellules[p], colonnes[p]]) ajouter(cible, montant);
    }
    // Sur la ligne et au total général, un cadeau sans prix compte une seule fois.
    ajouter(ligne, parts ? cadeau.prixCentimes : null);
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

const place = (cadeau) => cadeau.enfants.length > 0 && cadeau.participants.length > 0;
const memes = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

// « source » : null depuis la liste, sinon la cellule d'origine. « cible » : null vers la liste.
// Rend le même objet si rien ne change.
export function deposer(cadeau, evenement, source, cible, mode = 'deplacer') {
  if (!cible) {
    // Une carte prise dans la liste et lâchée sur la liste : geste annulé, rien à retirer.
    if (!source) return cadeau;
    if (!cadeau.enfants.length && !cadeau.participants.length) return cadeau;
    return { ...cadeau, enfants: [], participants: [], parts: null };
  }
  let enfants = [cible.ligne];
  if (cible.ligne === COMMUN) {
    enfants = place(cadeau) && cadeau.enfants.length > 1 ? cadeau.enfants : [...evenement.enfants];
  }

  const { participantId } = cible;
  let participants = cadeau.participants;
  if (!place(cadeau)) participants = [participantId];
  else if (!participants.includes(participantId)) {
    if (mode === 'partager') participants = [...participants, participantId];
    else if (!source) participants = [participantId];
    // La carte glissée n'existe plus (modifiée ailleurs entre-temps) : on ne touche à rien.
    else if (!participants.includes(source.participantId)) return cadeau;
    else participants = participants.map((p) => (p === source.participantId ? participantId : p));
  }

  const memesParticipants = memes(participants, cadeau.participants);
  if (memesParticipants && memes(enfants, cadeau.enfants)) return cadeau;
  return { ...cadeau, enfants, participants, parts: memesParticipants ? cadeau.parts : null };
}

export const besoinChoix = (cadeau, cible) =>
  Boolean(cible) && place(cadeau) && !cadeau.participants.includes(cible.participantId);

// Contenu d'un glisser ; null s'il ne vient pas d'une carte de cadeau.
export function lireGlisse(texte) {
  let glisse;
  try { glisse = JSON.parse(texte); } catch { return null; }
  const { cadeauId, source } = glisse ?? {};
  if (typeof cadeauId !== 'string') return null;
  if (source !== null && !(typeof source?.ligne === 'string' && typeof source.participantId === 'string')) return null;
  return { cadeauId, source };
}
