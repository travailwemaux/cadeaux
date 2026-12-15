// Fiche d'un cadeau : tout se règle ici.
import { el, zoneErreur, executer, confirmer, ouvrirFenetre } from '../dom.js';
import {
  COMMUN, parsePrix, formatEuros, partager, partsDe, normaliserParts, validerCadeau, problemeRoles, parentsDe,
  changeDepuis,
} from '../domain.js';
import { cadeauRetenant } from '../idees.js';
import { trierParPrenom, prenomDe } from './commun.js';
import { champImage } from './champ-image.js';

// Prix en cours de saisie, ou null s'il est vide ou illisible.
const prixSaisi = (texte) => {
  try { return parsePrix(texte); } catch { return null; }
};

// « cadeau » sans « id » : un nouveau cadeau, prérempli.
export function ouvrirFenetreCadeau(ctx, evenement, cadeau) {
  const existant = cadeau.id ? cadeau : null;
  // Fixé à l'ouverture : un nouvel essai réécrit le même cadeau.
  const id = cadeau.id ?? ctx.depot.nouvelId('cadeaux');
  const parents = parentsDe(ctx.etat.roles);
  const membres = trierParPrenom(ctx.etat.membres);
  const erreur = zoneErreur();

  const libelle = el('input', { type: 'text', maxlength: 80, value: cadeau.libelle });
  const prix = el('input', {
    type: 'text', inputmode: 'decimal', placeholder: '45 €',
    value: cadeau.prixCentimes ? formatEuros(cadeau.prixCentimes) : '',
  });
  const option = (m) => el('option', { value: m.id }, m.prenom);
  const payeur = el('select', {},
    el('option', { value: '' }, '— Personne (à acheter) —'),
    membres.filter((m) => parents.includes(m.id)).map(option),
    el('option', { value: COMMUN }, 'Compte commun'),
    membres.filter((m) => evenement.donateurs.includes(m.id) && !parents.includes(m.id)).map(option),
    // Acheteur venu d'une idée ou déjà enregistré, sans être parent ni donateur : il reste proposé.
    membres.filter((m) => m.id === cadeau.payeurId && !parents.includes(m.id) && !evenement.donateurs.includes(m.id))
      .map(option));
  payeur.value = cadeau.payeurId ?? '';
  const image = champImage(cadeau.imageUrl);

  const coche = (liste, idMembre) => el('input', { type: 'checkbox', checked: liste.includes(idMembre) });
  const pour = membres.filter((m) => evenement.beneficiaires.includes(m.id))
    .map((m) => ({ id: m.id, prenom: m.prenom, coche: coche(cadeau.beneficiaires, m.id) }));
  const offrants = membres.filter((m) => evenement.donateurs.includes(m.id)).map((m) => ({
    id: m.id,
    prenom: m.prenom,
    coche: coche(cadeau.donateurs, m.id),
    part: el('input', { type: 'text', inputmode: 'decimal', 'aria-label': `Part de ${m.prenom}` }),
  }));
  const choisis = (liste) => liste.filter((x) => x.coche.checked).map((x) => x.id);

  // On ne s'offre pas un cadeau à soi-même : la case cochée d'un côté grise l'autre.
  const soiMeme = el('p', { class: 'discret' },
    'Une personne ne s’offre pas un cadeau : décochez-la d’un côté pour la cocher de l’autre.');
  const griser = () => {
    let grise = false;
    for (const o of offrants) {
      const b = pour.find((x) => x.id === o.id);
      if (!b) continue;
      o.coche.disabled = b.coche.checked;
      b.coche.disabled = o.coche.checked;
      grise ||= o.coche.disabled || b.coche.disabled;
    }
    soiMeme.hidden = !grise;
  };

  // « modifiees » : des parts différentes du partage égal ont été saisies.
  let modifiees = Boolean(cadeau.parts);
  const information = el('p', { class: 'discret', role: 'status' });
  const afficherParts = (parts) => {
    for (const o of offrants) {
      const montant = parts?.[o.id];
      o.part.hidden = !o.coche.checked || !prixSaisi(prix.value);
      o.part.value = !o.part.hidden && montant !== undefined ? formatEuros(montant) : '';
    }
  };
  const egaliser = () => {
    information.textContent = modifiees ? 'Les parts sont redevenues égales.' : '';
    modifiees = false;
    const montant = prixSaisi(prix.value);
    afficherParts(montant ? partager(montant, choisis(offrants)) : null);
  };
  prix.addEventListener('input', egaliser);
  for (const o of offrants) {
    o.coche.addEventListener('change', () => { griser(); egaliser(); });
    o.part.addEventListener('input', () => { modifiees = true; information.textContent = ''; });
  }
  for (const b of pour) b.coche.addEventListener('change', griser);
  afficherParts(partsDe(cadeau));
  griser();

  const enregistrer = el('button', { type: 'submit' }, 'Enregistrer');
  const annuler = el('button', { type: 'button', class: 'secondaire' }, 'Annuler');
  const supprimer = existant && el('button', { type: 'button', class: 'lien danger pousse' }, 'Supprimer');

  const verifierEtLire = (imageUrl) => {
    const courant = ctx.etat.evenements.find((e) => e.id === evenement.id);
    if (!courant) throw new Error('Cet événement vient d’être supprimé.');
    const prixCentimes = parsePrix(prix.value);
    const donateurs = choisis(offrants);
    const saisies = modifiees && prixCentimes
      ? Object.fromEntries(offrants.filter((o) => o.coche.checked).map((o) => [o.id, parsePrix(o.part.value)]))
      : null;
    const donnees = {
      evenementId: evenement.id,
      libelle: libelle.value.trim(),
      prixCentimes,
      imageUrl,
      payeurId: payeur.value || null,
      beneficiaires: choisis(pour),
      donateurs,
      parts: normaliserParts(saisies, prixCentimes, donateurs),
      ideeId: cadeau.ideeId,
      // Les parts cochées remboursées restent, tant que leur donateur reste.
      rembourses: Object.fromEntries(Object.entries(
        ctx.etat.cadeaux.find((c) => c.id === id)?.rembourses ?? {}).filter(([m]) => donateurs.includes(m))),
    };
    if (existant) {
      const actuel = ctx.etat.cadeaux.find((c) => c.id === id);
      const change = changeDepuis(existant, actuel);
      if (change === 'supprime') throw new Error('Ce cadeau vient d’être supprimé : il n’a pas été recréé.');
      // Un essai resté en attente figure déjà dans la liste : ce n'est pas une modification d'un autre.
      if (change === 'modifie' && changeDepuis(donnees, actuel)) {
        throw new Error('Ce cadeau a été modifié entre-temps. Fermez la fiche puis rouvrez-la.');
      }
    } else if (cadeau.ideeId) {
      const autre = cadeauRetenant(cadeau.ideeId, ctx.etat.cadeaux);
      if (autre && autre.id !== id) throw new Error('Cette idée vient d’être retenue.');
    }
    const probleme = problemeRoles(ctx.etat.roles, ctx.etat.membres);
    if (probleme) throw new Error(probleme);
    const erreurs = validerCadeau(donnees, courant, parents, [cadeau.payeurId].filter(Boolean));
    if (erreurs.length) throw new Error(erreurs.join(' '));
    return donnees;
  };

  const { fermer } = ouvrirFenetre(existant ? 'Modifier le cadeau' : 'Nouveau cadeau',
    el('form', {
      novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        executer(enregistrer, erreur, async () => {
          const donnees = verifierEtLire(await image.valeur());
          await ctx.depot.enregistrerCadeau(id, donnees);
          fermer();
        });
      },
    },
    el('label', {}, 'Libellé', libelle),
    el('label', {}, 'Prix (obligatoire si acheté)', prix),
    el('label', {}, 'Payé par', payeur),
    el('fieldset', {}, el('legend', {}, 'Pour'),
      pour.map((b) => el('label', { class: 'coche' }, b.coche, b.prenom))),
    el('fieldset', {}, el('legend', {}, 'De la part de'),
      offrants.map((o) => el('div', { class: 'part' }, el('label', { class: 'coche' }, o.coche, o.prenom), o.part))),
    soiMeme,
    information,
    image.element,
    erreur,
    el('div', { class: 'ligne' }, supprimer, annuler, enregistrer)));

  annuler.addEventListener('click', fermer);
  supprimer?.addEventListener('click', () => executer(supprimer, erreur, async () => {
    const nom = existant.libelle;
    const pourQui = existant.beneficiaires.map((b) => prenomDe(ctx, b)).join(', ');
    const paye = ctx.etat.cadeaux.find((c) => c.id === existant.id)?.payeurId
      ? ' Il est déjà payé : la dépense et les parts à rembourser disparaîtront.' : '';
    if (!await confirmer(`Supprimer « ${nom} » (pour ${pourQui}) ?${paye}`, 'Supprimer')) return;
    await ctx.depot.supprimerCadeau(existant.id);
    fermer();
  }));
}
