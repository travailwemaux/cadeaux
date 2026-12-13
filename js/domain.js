// Calculs et règles de l'application, sans DOM ni Firebase.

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

export function soldes(cadeaux, reglements) {
  const paires = new Map(); // « a|b » avec a < b ; positif : a doit à b
  const ajouter = (deId, aId, montant) => {
    const [a, b, signe] = deId < aId ? [deId, aId, 1] : [aId, deId, -1];
    const cle = JSON.stringify([a, b]);
    paires.set(cle, (paires.get(cle) ?? 0) + signe * montant);
  };
  for (const { prixCentimes, acheteurId, rembourseurs } of cadeaux) {
    if (!acheteurId || !prixCentimes) continue;
    for (const [id, part] of Object.entries(partager(prixCentimes, rembourseurs))) {
      if (id !== acheteurId) ajouter(id, acheteurId, part);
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

export function lignesPour(liste, session) {
  // Les dettes entre d'autres personnes pourraient révéler ses propres cadeaux.
  return liste.filter((s) => s.deId === session.membreId || s.aId === session.membreId);
}

const sansAccents = (texte) => texte.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function membreIdDepuisPrenom(prenom, idsExistants) {
  const base = sansAccents(prenom).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'membre';
  let id = base;
  for (let n = 2; idsExistants.includes(id); n += 1) id = `${base}-${n}`;
  return id;
}

export function prenomPris(prenom, membres, saufId) {
  return membres.some((m) => m.id !== saufId && sansAccents(m.prenom) === sansAccents(prenom));
}

export function validerCadeau(cadeau, evenement, moi) {
  const { libelle, beneficiaireId, prixCentimes, imageUrl, acheteurId, rembourseurs } = cadeau;
  const erreurs = [];
  if (!libelle.trim()) erreurs.push('Indiquez un libellé.');
  if (!evenement.participants.includes(beneficiaireId)) erreurs.push('Choisissez un bénéficiaire parmi les participants.');
  if (beneficiaireId === moi) erreurs.push('Vous ne pouvez pas saisir un cadeau pour vous-même.');
  if (acheteurId && !prixCentimes) erreurs.push('Indiquez le prix d’un cadeau acheté.');
  if (beneficiaireId && (acheteurId === beneficiaireId || rembourseurs.includes(beneficiaireId))) {
    erreurs.push('Le bénéficiaire ne peut ni acheter ni rembourser son cadeau.');
  }
  if (imageUrl && !/^https:\/\//i.test(imageUrl)) {
    erreurs.push('Le lien de l’image doit être une adresse https (« https://… »).');
  } else if (imageUrl && imageUrl.length > 2000) {
    erreurs.push('Le lien de l’image est trop long.');
  }
  return erreurs;
}

// Identifiants de membre des comptes de l'application (les parents).
export function comptesDe(roles) {
  return [...new Set(roles.filter((r) => r.role === 'admin').map((r) => r.membreId))].sort();
}

// Comptes autorisés à voir un cadeau : tous sauf son bénéficiaire.
export function visiblePour(cadeau, comptes) {
  return comptes.filter((id) => id !== cadeau.beneficiaireId);
}

export function membreUtilise(id, { evenements, cadeaux, reglements, roles }) {
  return evenements.some((e) => e.participants.includes(id))
    || cadeaux.some((c) => c.beneficiaireId === id || c.acheteurId === id || c.rembourseurs.includes(id))
    || reglements.some((r) => r.deId === id || r.aId === id)
    || roles.some((r) => r.membreId === id);
}

export function retraitsImpossibles(evenement, participants, cadeaux, moi) {
  // On ne voit pas ses propres cadeaux : on ne peut donc pas se retirer soi-même.
  return evenement.participants.filter((id) => !participants.includes(id)
    && (id === moi || cadeaux.some((c) => c.evenementId === evenement.id && c.beneficiaireId === id)));
}

export function grouperParBeneficiaire(cadeaux, membres) {
  const prenoms = new Map(membres.map((m) => [m.id, m.prenom]));
  const groupes = new Map();
  for (const cadeau of cadeaux) {
    if (!groupes.has(cadeau.beneficiaireId)) groupes.set(cadeau.beneficiaireId, []);
    groupes.get(cadeau.beneficiaireId).push(cadeau);
  }
  return [...groupes]
    .map(([id, liste]) => ({
      id,
      prenom: prenoms.get(id) ?? '?',
      cadeaux: liste.sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr')),
    }))
    .sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'));
}

export function phraseSolde({ deId, aId, montantCentimes }, session, nom) {
  const montant = formatEuros(montantCentimes);
  if (deId === session.membreId) return `Vous devez ${montant} à ${nom(aId)}`;
  return `${nom(deId)} vous doit ${montant}`;
}

// Raison pour laquelle on ne peut pas saisir de cadeaux sans risquer de gâcher la surprise, ou null.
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
  if (comptesDe(roles).length !== roles.length) {
    return 'Deux comptes ont le même « membreId » : corrigez les rôles dans la console Firebase.';
  }
  return null;
}

// Cadeaux à réécrire, avec la liste corrigée des comptes qui peuvent les voir.
export function cadeauxMalMarques(cadeaux, comptes) {
  return cadeaux
    .map((c) => ({ c, voulu: visiblePour(c, comptes) }))
    .filter(({ c, voulu }) => [...(c.visiblePour ?? [])].sort().join() !== voulu.join())
    .map(({ c, voulu }) => ({ ...c, visiblePour: voulu }));
}
