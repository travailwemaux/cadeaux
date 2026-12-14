// Calculs et règles de l'application, sans DOM ni Firebase.

// Identifiant réservé : le compte commun, qui paie mais n'est pas une personne.
export const COMMUN = 'commun';

export function parsePrix(texte) {
  if (texte.trim() === '') return null;
  const net = texte.replace(/\s/g, '').replace(/€$/, '');
  const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(net);
  const centimes = m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : 0;
  if (centimes <= 0) throw new Error('Prix invalide');
  return centimes;
}

export function formatEuros(centimes) {
  const reste = centimes % 100;
  const decimales = reste ? `,${String(reste).padStart(2, '0')}` : '';
  return `${Math.trunc(centimes / 100)}${decimales} €`;
}

export function partager(prixCentimes, rembourseurs) {
  const ids = [...rembourseurs].sort();
  const parts = {};
  if (ids.length === 0) return parts;
  const base = Math.floor(prixCentimes / ids.length);
  const reste = prixCentimes % ids.length;
  ids.forEach((id, i) => { parts[id] = base + (i < reste ? 1 : 0); });
  return parts;
}

const sansAccents = (texte) => texte.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function membreIdDepuisPrenom(prenom, idsExistants) {
  const base = sansAccents(prenom).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'membre';
  let id = base;
  for (let n = 2; id === COMMUN || idsExistants.includes(id); n += 1) id = `${base}-${n}`;
  return id;
}

export function prenomPris(prenom, membres, saufId) {
  return membres.some((m) => m.id !== saufId && sansAccents(m.prenom) === sansAccents(prenom));
}

export function erreurMembre({ prenom, id, existant }, membres) {
  if (existant && !membres.some((m) => m.id === id)) return 'Ce membre vient d’être supprimé.';
  if (!prenom) return 'Indiquez un prénom.';
  if (prenomPris(prenom, membres, id)) return 'Ce prénom existe déjà.';
  return null;
}

// Rond affiché à la place d'une photo.
export const initiale = (prenom) => [...prenom.trim()][0]?.toLocaleUpperCase('fr') ?? '?';

export const teinte = (id) => [...id].reduce((somme, c) => somme + c.codePointAt(0), 0) % 4;

export function validerEvenement({ nom, enfants, participants }, membres) {
  const type = new Map(membres.map((m) => [m.id, m.type]));
  const erreurs = [];
  if (!nom.trim()) erreurs.push('Indiquez un nom.');
  if (!enfants.length || enfants.some((id) => type.get(id) !== 'enfant')) {
    erreurs.push('Choisissez au moins un enfant.');
  }
  if (participants.some((id) => type.get(id) !== 'adulte')) {
    erreurs.push('Un participant doit être un adulte.');
  }
  return erreurs;
}

const sommeExacte = (parts, prixCentimes, participants) => {
  const ids = Object.keys(parts);
  return ids.length === participants.length
    && participants.every((id) => Number.isInteger(parts[id]) && parts[id] >= 0)
    && ids.reduce((total, id) => total + parts[id], 0) === prixCentimes;
};

// Part de chaque participant ; null tant qu'il manque le prix ou les participants.
export function partsDe({ prixCentimes, participants, parts }) {
  if (!prixCentimes || !participants.length) return null;
  if (parts && sommeExacte(parts, prixCentimes, participants)) return parts;
  return partager(prixCentimes, participants);
}

// Des parts égales ne sont pas enregistrées : elles suivront le prix.
export function normaliserParts(parts, prixCentimes, participants) {
  if (!parts || !prixCentimes) return null;
  const egales = partager(prixCentimes, participants);
  return participants.every((id) => parts[id] === egales[id]) ? null : parts;
}

const CHAMPS = ['libelle', 'prixCentimes', 'imageUrl', 'payeurId', 'enfants', 'participants', 'parts'];
// Forme comparable : l'ordre des identifiants ne compte pas.
const empreinte = (cadeau) => JSON.stringify(CHAMPS.map((champ) => {
  const v = cadeau[champ] ?? null;
  if (Array.isArray(v)) return [...v].sort();
  return v && typeof v === 'object' ? Object.entries(v).sort() : v;
}));

// Ce qu'il est advenu d'un cadeau depuis l'ouverture de sa fiche : 'supprime', 'modifie' ou null.
export function changeDepuis(ouvert, courant) {
  if (!courant) return 'supprime';
  return empreinte(ouvert) === empreinte(courant) ? null : 'modifie';
}

export function validerCadeau(cadeau, evenement, parents) {
  const { libelle, prixCentimes, imageUrl, payeurId, enfants, participants, parts } = cadeau;
  const erreurs = [];
  if (!libelle.trim()) erreurs.push('Indiquez un libellé.');
  if (enfants.some((id) => !evenement.enfants.includes(id))) {
    erreurs.push('Choisissez un enfant de l’événement.');
  }
  if (participants.some((id) => !evenement.participants.includes(id))) {
    erreurs.push('Choisissez des participants de l’événement.');
  }
  if (payeurId && ![COMMUN, ...parents, ...evenement.participants].includes(payeurId)) {
    erreurs.push('« Payé par » doit être un parent, le compte commun ou un participant.');
  }
  if (payeurId && !prixCentimes) erreurs.push('Indiquez le prix d’un cadeau acheté.');
  if (parts && !(prixCentimes && sommeExacte(parts, prixCentimes, participants))) {
    erreurs.push('La somme des parts doit être égale au prix.');
  }
  if (imageUrl && !/^https:\/\//i.test(imageUrl)) {
    erreurs.push('Le lien de l’image doit être une adresse https (« https://… »).');
  } else if (imageUrl && imageUrl.length > 2000) {
    erreurs.push('Le lien de l’image est trop long.');
  }
  return erreurs;
}

// Identifiants de membre des comptes de l'application (les parents).
export function parentsDe(roles) {
  return [...new Set(roles.filter((r) => r.role === 'admin').map((r) => r.membreId))].sort();
}

const liensDe = ({ enfants = [], participants = [], payeurId }) => [...enfants, ...participants, payeurId];

export function membreUtilise(id, { evenements, cadeaux, reglements, roles }) {
  return evenements.some((e) => liensDe(e).includes(id))
    || cadeaux.some((c) => liensDe(c).includes(id))
    || reglements.some((r) => r.deId === id || r.aId === id)
    || roles.some((r) => r.membreId === id);
}

export function retraitsImpossibles(evenement, { enfants, participants }, cadeaux, reglements, parents) {
  const retires = [
    ...evenement.enfants.filter((id) => !enfants.includes(id)),
    ...evenement.participants.filter((id) => !participants.includes(id)),
  ];
  const ici = (x) => x.evenementId === evenement.id;
  // Un parent peut toujours avoir payé, même sans être participant.
  const utilise = (id) => cadeaux.filter(ici).some((c) => c.enfants.includes(id) || c.participants.includes(id)
      || (c.payeurId === id && !parents.includes(id)))
    || reglements.filter(ici).some((r) => r.deId === id || r.aId === id);
  return retires.filter(utilise).sort();
}

// Raison pour laquelle on ne peut pas saisir de cadeaux sans fausser les comptes, ou null.
export function problemeRoles(roles, membres) {
  const inconnus = roles.map((r) => r.role).filter((r) => r !== 'admin');
  if (inconnus.length) {
    return `Rôle inconnu dans la base : « ${inconnus.join(', ')} ». Le seul rôle est « admin » : corrigez-le dans la console Firebase.`;
  }
  const existants = new Set(membres.map((m) => m.id));
  const orphelins = roles.filter((r) => !existants.has(r.membreId)).map((r) => r.membreId || '(vide)');
  if (orphelins.length) {
    return `Un compte n’est relié à aucun membre (identifiant : ${orphelins.join(', ')}). Identifiants existants : ${[...existants].join(', ') || 'aucun'}. Ajoutez le membre manquant ou corrigez « membreId » dans la console Firebase.`;
  }
  if (parentsDe(roles).length !== roles.length) {
    return 'Deux comptes ont le même « membreId » : corrigez les rôles dans la console Firebase.';
  }
  return null;
}
