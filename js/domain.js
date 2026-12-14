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

export function validerEvenement({ nom, beneficiaires, donateurs }, membres) {
  const existants = new Set(membres.map((m) => m.id));
  const erreurs = [];
  if (!nom.trim()) erreurs.push('Indiquez un nom.');
  if (!beneficiaires.length) erreurs.push('Choisissez au moins une personne qui reçoit.');
  if (!donateurs.length) erreurs.push('Choisissez au moins une personne qui offre.');
  if ([...beneficiaires, ...donateurs].some((id) => !existants.has(id))) erreurs.push('Un membre choisi n’existe plus.');
  return erreurs;
}

// Lien https, ou image choisie sur l'appareil et réduite (enregistrée en texte).
function erreurImage(url) {
  if (!url) return null;
  if (url.startsWith('data:image/jpeg;base64,')) return url.length > 300000 ? 'L’image est trop lourde.' : null;
  if (!/^https:\/\//i.test(url)) return 'Le lien de l’image doit être une adresse https (« https://… »).';
  return url.length > 2000 ? 'Le lien de l’image est trop long.' : null;
}

// Sans destinataire, c'est un cadeau « à offrir » : il doit déjà être acheté.
export function validerIdee({ membreId, libelle, prixCentimes, imageUrl, payeurId }, membres) {
  const erreurs = [];
  if (membreId ? !membres.some((m) => m.id === membreId) : !payeurId) {
    erreurs.push('Indiquez pour qui est l’idée, ou l’acheteur d’un cadeau à offrir.');
  }
  if (!libelle.trim()) erreurs.push('Indiquez un libellé.');
  if (erreurImage(imageUrl)) erreurs.push(erreurImage(imageUrl));
  if (payeurId && payeurId !== COMMUN && !membres.some((m) => m.id === payeurId)) {
    erreurs.push('Choisissez un acheteur parmi les membres.');
  }
  if (payeurId && !prixCentimes) erreurs.push('Indiquez le prix : il est obligatoire quand un acheteur est indiqué.');
  return erreurs;
}

const sommeExacte = (parts, prixCentimes, donateurs) => {
  const ids = Object.keys(parts);
  return ids.length === donateurs.length
    && donateurs.every((id) => Number.isInteger(parts[id]) && parts[id] >= 0)
    && ids.reduce((total, id) => total + parts[id], 0) === prixCentimes;
};

// Part de chaque participant ; null tant qu'il manque le prix ou les donateurs.
export function partsDe({ prixCentimes, donateurs, parts }) {
  if (!prixCentimes || !donateurs.length) return null;
  if (parts && sommeExacte(parts, prixCentimes, donateurs)) return parts;
  return partager(prixCentimes, donateurs);
}

// Des parts égales ne sont pas enregistrées : elles suivront le prix.
export function normaliserParts(parts, prixCentimes, donateurs) {
  if (!parts || !prixCentimes) return null;
  const egales = partager(prixCentimes, donateurs);
  return donateurs.every((id) => parts[id] === egales[id]) ? null : parts;
}

const CHAMPS = ['libelle', 'prixCentimes', 'imageUrl', 'payeurId', 'beneficiaires', 'donateurs', 'parts'];
// Forme comparable : l'ordre des identifiants ne compte pas.
const empreinte = (objet, champs) => JSON.stringify(champs.map((champ) => {
  const v = objet[champ] ?? null;
  if (Array.isArray(v)) return [...v].sort();
  return v && typeof v === 'object' ? Object.entries(v).sort() : v;
}));

// Ce qu'il est advenu d'un cadeau depuis l'ouverture de sa fiche : 'supprime', 'modifie' ou null.
const comparer = (champs) => (ouvert, courant) => {
  if (!courant) return 'supprime';
  return empreinte(ouvert, champs) === empreinte(courant, champs) ? null : 'modifie';
};
export const changeDepuis = comparer(CHAMPS);
export const changeEvenement = comparer(['nom', 'date', 'beneficiaires', 'donateurs']);

// « acheteurs » : déjà notés comme ayant acheté (idée ou cadeau existant), même sans être donateurs.
export function validerCadeau(cadeau, evenement, parents, acheteurs = []) {
  const { libelle, prixCentimes, imageUrl, payeurId, beneficiaires, donateurs, parts } = cadeau;
  const erreurs = [];
  if (!libelle.trim()) erreurs.push('Indiquez un libellé.');
  if (!beneficiaires.length) erreurs.push('Choisissez au moins un bénéficiaire.');
  if (beneficiaires.some((id) => !evenement.beneficiaires.includes(id))) {
    erreurs.push('Choisissez un bénéficiaire de l’événement.');
  }
  if (donateurs.some((id) => !evenement.donateurs.includes(id))) {
    erreurs.push('Choisissez des donateurs de l’événement.');
  }
  if (donateurs.some((id) => beneficiaires.includes(id))) erreurs.push('On ne s’offre pas un cadeau à soi-même.');
  if (payeurId && ![COMMUN, ...parents, ...evenement.donateurs, ...acheteurs].includes(payeurId)) {
    erreurs.push('« Payé par » doit être un parent, le compte commun ou un donateur.');
  }
  if (payeurId && !prixCentimes) erreurs.push('Indiquez le prix d’un cadeau acheté.');
  if (parts && !(prixCentimes && sommeExacte(parts, prixCentimes, donateurs))) {
    erreurs.push('La somme des parts doit être égale au prix.');
  }
  if (erreurImage(imageUrl)) erreurs.push(erreurImage(imageUrl));
  return erreurs;
}

// Identifiants de membre des comptes de l'application (les parents).
export function parentsDe(roles) {
  return [...new Set(roles.filter((r) => r.role === 'admin').map((r) => r.membreId))].sort();
}

const liensDe = ({ beneficiaires = [], donateurs = [], payeurId }) => [...beneficiaires, ...donateurs, payeurId];

// Où un membre figure encore, en clair : ce qu'il faut modifier avant de pouvoir le supprimer.
export function usagesMembre(id, { idees = [], evenements, cadeaux, reglements, roles }) {
  const nommer = (liste, un, plusieurs) => [
    ...liste.slice(0, 3).map(un),
    ...(liste.length > 3 ? [plusieurs(liste.length - 3)] : []),
  ];
  return [
    ...(roles.some((r) => r.membreId === id) ? ['un compte de connexion'] : []),
    ...nommer(evenements.filter((e) => liensDe(e).includes(id)),
      (e) => `l’événement « ${e.nom} »`, (n) => `${n} autres événements`),
    ...nommer(cadeaux.filter((c) => liensDe(c).includes(id)),
      (c) => `le cadeau « ${c.libelle} »`, (n) => `${n} autres cadeaux`),
    ...nommer(idees.filter((i) => i.membreId === id || i.payeurId === id),
      (i) => `l’idée « ${i.libelle} »`, (n) => `${n} autres idées`),
    ...(reglements.some((r) => r.deId === id || r.aId === id) ? ['un remboursement'] : []),
  ];
}

export const membreUtilise = (id, donnees) => usagesMembre(id, donnees).length > 0;

// Ceux qu'on ne peut pas retirer : ils ont, dans ce rôle, un cadeau ou un remboursement.
export function retraitsImpossibles(evenement, { beneficiaires, donateurs }, cadeaux, reglements, parents) {
  const retires = (liste, gardes) => liste.filter((id) => !gardes.includes(id));
  const ici = (x) => x.evenementId === evenement.id;
  const rembourse = (id) => reglements.filter(ici).some((r) => r.deId === id || r.aId === id);
  const recoit = (id) => cadeaux.filter(ici).some((c) => c.beneficiaires.includes(id));
  // Un parent peut toujours avoir payé, même sans être donateur.
  const offre = (id) => cadeaux.filter(ici).some((c) => c.donateurs.includes(id)
    || (c.payeurId === id && !parents.includes(id)));
  return [...new Set([
    ...retires(evenement.beneficiaires, beneficiaires).filter((id) => recoit(id) || rembourse(id)),
    ...retires(evenement.donateurs, donateurs).filter((id) => offre(id) || rembourse(id)),
  ])].sort();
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
