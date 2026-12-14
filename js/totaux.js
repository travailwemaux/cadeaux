// Totaux d'un événement : par bénéficiaire, par donateur et au total. Sans DOM ni Firebase.
import { COMMUN, partsDe, partager } from './domain.js';

// Partage les parts d'un cadeau commun entre les bénéficiaires. Les centimes de chaque donateur
// sont placés bout à bout, puis distribués à tour de rôle : lignes et colonnes concordent.
export function repartir(parts, beneficiaires) {
  const ids = [...beneficiaires].sort();
  const n = ids.length;
  const resultat = Object.fromEntries(ids.map((b) => [b, {}]));
  let debut = 0;
  for (const donateur of Object.keys(parts).sort()) {
    const fin = debut + parts[donateur];
    ids.forEach((beneficiaire, i) => {
      resultat[beneficiaire][donateur] = Math.floor((fin + n - 1 - i) / n) - Math.floor((debut + n - 1 - i) / n);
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

export function totauxEvenement(evenement, cadeaux) {
  // Une personne citée par un cadeau mais retirée de l'événement garde ses totaux : rien ne disparaît.
  const beneficiaires = [...new Set([...evenement.beneficiaires, ...cadeaux.flatMap((c) => c.beneficiaires)])];
  const donateurs = [...new Set([...evenement.donateurs, ...cadeaux.flatMap((c) => c.donateurs)])];
  const parBeneficiaire = Object.fromEntries(beneficiaires.map((id) => [id, { ...compteur(), nombre: 0, communs: 0 }]));
  const parDonateur = Object.fromEntries(donateurs.map((id) => [id, compteur()]));
  const sansDonateur = compteur();
  const general = compteur();
  const sections = [...beneficiaires, COMMUN].map((id) => ({ id, cadeaux: [] }));
  const section = (id) => sections.find((s) => s.id === id);

  for (const cadeau of cadeaux) {
    const pour = cadeau.beneficiaires;
    const prix = cadeau.prixCentimes || null;
    const seul = pour.length === 1 ? pour[0] : null;
    section(seul ?? COMMUN).cadeaux.push(cadeau.id);
    if (seul) parBeneficiaire[seul].nombre += 1;
    else pour.forEach((b) => { parBeneficiaire[b].communs += 1; });

    ajouter(general, prix);
    const parts = partsDe(cadeau);
    if (parts) for (const d of cadeau.donateurs) ajouter(parDonateur[d], parts[d]);
    else if (cadeau.donateurs.length) for (const d of cadeau.donateurs) ajouter(parDonateur[d], null);
    else ajouter(sansDonateur, prix);

    if (!prix) pour.forEach((b) => ajouter(parBeneficiaire[b], null));
    else if (parts) {
      for (const [b, montants] of Object.entries(repartir(parts, pour))) {
        ajouter(parBeneficiaire[b], Object.values(montants).reduce((somme, m) => somme + m, 0));
      }
    } else {
      for (const [b, montant] of Object.entries(partager(prix, pour))) ajouter(parBeneficiaire[b], montant);
    }
  }

  const commun = evenement.beneficiaires.length > 1 || section(COMMUN).cadeaux.length > 0;
  return {
    ...general, parBeneficiaire, parDonateur, sansDonateur,
    sections: sections.filter((s) => s.id !== COMMUN || commun),
  };
}

// « Qui offre à qui » : les cadeaux avec un prix, achetés ou non.
export function croiser(evenement, cadeaux) {
  const beneficiaires = [...new Set([...evenement.beneficiaires, ...cadeaux.flatMap((c) => c.beneficiaires)])];
  const donateurs = [...new Set([...evenement.donateurs, ...cadeaux.flatMap((c) => c.donateurs)])];
  const lignes = beneficiaires.map((id) => ({ id, parDonateur: {}, sansDonateur: 0, total: 0 }));
  const ligne = (id) => lignes.find((l) => l.id === id);

  for (const cadeau of cadeaux) {
    if (!cadeau.prixCentimes) continue;
    const parts = partsDe(cadeau);
    if (!parts) {
      for (const [b, montant] of Object.entries(partager(cadeau.prixCentimes, cadeau.beneficiaires))) {
        ligne(b).sansDonateur += montant;
        ligne(b).total += montant;
      }
      continue;
    }
    for (const [b, montants] of Object.entries(repartir(parts, cadeau.beneficiaires))) {
      for (const [d, montant] of Object.entries(montants)) {
        ligne(b).parDonateur[d] = (ligne(b).parDonateur[d] ?? 0) + montant;
        ligne(b).total += montant;
      }
    }
  }

  const somme = (valeur) => lignes.reduce((total, l) => total + valeur(l), 0);
  return {
    lignes,
    colonnes: donateurs.map((id) => ({ id, total: somme((l) => l.parDonateur[id] ?? 0) })),
    sansDonateur: somme((l) => l.sansDonateur),
    total: somme((l) => l.total),
  };
}

// Le prochain événement à venir ; à défaut le plus récent ; à défaut un événement sans date.
export function evenementParDefaut(evenements, aujourdhui) {
  const parDate = [...evenements].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.nom.localeCompare(b.nom, 'fr'));
  const dates = parDate.filter((e) => e.date);
  return dates.find((e) => e.date >= aujourdhui) ?? dates.at(-1) ?? parDate[0] ?? null;
}

// « Qui offre quoi à qui » : les cadeaux de chaque case, avec la part du donateur pour ce bénéficiaire.
export function repartition(evenement, cadeaux) {
  const beneficiaires = [...new Set([...evenement.beneficiaires, ...cadeaux.flatMap((c) => c.beneficiaires)])];
  const donateurs = [...new Set([...evenement.donateurs, ...cadeaux.flatMap((c) => c.donateurs)])];
  const lignes = beneficiaires.map((id) => ({
    id, cases: Object.fromEntries(donateurs.map((d) => [d, []])), sansDonateur: [],
  }));
  const ligne = (id) => lignes.find((l) => l.id === id);

  for (const cadeau of cadeaux) {
    const pour = cadeau.beneficiaires;
    const prix = cadeau.prixCentimes || null;
    if (!cadeau.donateurs.length) {
      const montants = prix && partager(prix, pour);
      for (const b of pour) ligne(b).sansDonateur.push({ id: cadeau.id, montant: prix ? montants[b] : null });
      continue;
    }
    const parts = partsDe(cadeau);
    const montants = parts && repartir(parts, pour);
    for (const b of pour) {
      for (const d of cadeau.donateurs) ligne(b).cases[d].push({ id: cadeau.id, montant: montants ? montants[b][d] : null });
    }
  }
  return { donateurs, lignes, avecSansDonateur: lignes.some((l) => l.sansDonateur.length > 0) };
}
