import { el, entete, zoneErreur, executer, confirmer } from '../dom.js';
import {
  COMMUN, parsePrix, formatEuros, partager, partsDe, normaliserParts, validerCadeau, problemeRoles, parentsDe,
  changeDepuis,
} from '../domain.js';
import { quandPret, trierParPrenom } from './commun.js';
import { vignette } from './elements.js';

// Prix en cours de saisie, ou null s'il est vide ou illisible.
const prixSaisi = (texte) => {
  try { return parsePrix(texte); } catch { return null; }
};

export function afficher(racine, ctx, { id, cadeau: idCadeau }) {
  let arretCadeaux = () => {};
  // Liste tenue à jour pendant que la fiche est ouverte : l'autre parent peut modifier le cadeau.
  let courants = [];
  const retour = `#/e/${id}`;

  const formulaire = (evenement, existant) => {
    // Créé à l'ouverture : un double appui réécrit le même document.
    const idFinal = existant?.id ?? ctx.depot.nouvelId('cadeaux');
    const parents = parentsDe(ctx.etat.roles);
    const membres = trierParPrenom(ctx.etat.membres);
    const erreur = zoneErreur();

    const libelle = el('input', { type: 'text', maxlength: 80, value: existant?.libelle ?? '' });
    const prix = el('input', {
      type: 'text', inputmode: 'decimal', placeholder: '45 €',
      value: existant?.prixCentimes ? formatEuros(existant.prixCentimes) : '',
    });
    const image = el('input', { type: 'url', placeholder: 'https://…', value: existant?.imageUrl ?? '' });
    const apercu = el('div', { class: 'apercu' });
    const montrerImage = () => {
      const url = image.value.trim();
      apercu.replaceChildren(...(url.startsWith('https://') ? [vignette(url)] : []));
    };
    image.addEventListener('change', montrerImage);
    montrerImage();

    const option = (m) => el('option', { value: m.id }, m.prenom);
    const payeur = el('select', {},
      el('option', { value: '' }, '— Personne (à acheter) —'),
      membres.filter((m) => parents.includes(m.id)).map(option),
      el('option', { value: COMMUN }, 'Compte commun'),
      membres.filter((m) => evenement.participants.includes(m.id) && !parents.includes(m.id)).map(option));
    payeur.value = existant?.payeurId ?? '';

    const coche = (m, liste) => el('input', { type: 'checkbox', checked: liste?.includes(m.id) ?? false });
    const enfants = membres.filter((m) => evenement.enfants.includes(m.id))
      .map((m) => ({ id: m.id, prenom: m.prenom, coche: coche(m, existant?.enfants) }));
    const offrants = membres.filter((m) => evenement.participants.includes(m.id)).map((m) => ({
      id: m.id,
      prenom: m.prenom,
      coche: coche(m, existant?.participants),
      part: el('input', { type: 'text', inputmode: 'decimal', 'aria-label': `Part de ${m.prenom}` }),
    }));
    const choisis = (liste) => liste.filter((x) => x.coche.checked).map((x) => x.id);

    // « modifiees » : l'utilisateur a saisi des parts différentes du partage égal.
    let modifiees = Boolean(existant?.parts);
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
      o.coche.addEventListener('change', egaliser);
      o.part.addEventListener('input', () => { modifiees = true; information.textContent = ''; });
    }
    afficherParts(existant ? partsDe(existant) : null);

    const bouton = el('button', { type: 'submit', class: 'large' }, 'Enregistrer');
    racine.append(
      entete(existant ? 'Modifier le cadeau' : 'Nouveau cadeau', { retour }),
      el('form', {
        novalidate: true,
        onsubmit: (e) => {
          e.preventDefault();
          executer(bouton, erreur, async () => {
            const probleme = problemeRoles(ctx.etat.roles, ctx.etat.membres);
            if (probleme) throw new Error(probleme);
            const change = existant && changeDepuis(existant, courants.find((c) => c.id === existant.id));
            if (change === 'supprime') throw new Error('Ce cadeau vient d’être supprimé : il n’a pas été recréé.');
            if (change === 'modifie') {
              throw new Error('Ce cadeau a été modifié entre-temps. Revenez en arrière puis rouvrez la fiche.');
            }
            const prixCentimes = parsePrix(prix.value);
            const participants = choisis(offrants);
            const saisies = modifiees && prixCentimes
              ? Object.fromEntries(offrants.filter((o) => o.coche.checked).map((o) => [o.id, parsePrix(o.part.value)]))
              : null;
            const donnees = {
              evenementId: id,
              libelle: libelle.value.trim(),
              prixCentimes,
              imageUrl: image.value.trim() || null,
              payeurId: payeur.value || null,
              enfants: choisis(enfants),
              participants,
              parts: normaliserParts(saisies, prixCentimes, participants),
            };
            const erreurs = validerCadeau(donnees, evenement, parents);
            if (erreurs.length) throw new Error(erreurs.join(' '));
            const cites = [donnees.payeurId, ...donnees.enfants, ...donnees.participants];
            const aMarquer = ctx.etat.membres.filter((m) => !m.reference && cites.includes(m.id)).map((m) => m.id);
            await ctx.depot.enregistrerCadeau(idFinal, donnees, aMarquer);
            ctx.naviguer(retour);
          });
        },
      },
      el('label', {}, 'Libellé', libelle),
      el('label', {}, 'Prix (obligatoire si acheté)', prix),
      el('label', {}, 'Payé par', payeur),
      el('div', { class: 'groupes' },
        el('fieldset', {}, el('legend', {}, 'Pour'),
          enfants.map((c) => el('label', { class: 'coche' }, c.coche, c.prenom))),
        el('fieldset', {}, el('legend', {}, 'Offert par'),
          offrants.length
            ? offrants.map((o) => el('div', { class: 'part' },
              el('label', { class: 'coche' }, o.coche, o.prenom), o.part))
            : el('p', { class: 'discret' }, 'Aucun participant dans cet événement.'))),
      information,
      el('label', {}, 'Image (lien copié sur internet)', image),
      apercu,
      erreur,
      bouton));

    if (existant) {
      const supprimer = el('button', { type: 'button', class: 'danger large etroit' }, 'Supprimer le cadeau');
      supprimer.addEventListener('click', () => executer(supprimer, erreur, async () => {
        if (!await confirmer(`Supprimer « ${existant.libelle} » ?`, 'Supprimer')) return;
        await ctx.depot.supprimerCadeau(existant.id);
        ctx.naviguer(retour);
      }));
      racine.append(supprimer);
    }
  };

  const arretListes = quandPret(ctx, () => {
    const evenement = ctx.etat.evenements.find((e) => e.id === id);
    if (!evenement) { ctx.naviguer('#/'); return; }
    if (idCadeau === 'nouveau') { formulaire(evenement, null); return; }
    let dessine = false;
    arretCadeaux = ctx.depot.observerCadeaux(id, (liste) => {
      courants = liste;
      if (dessine) return;
      const existant = liste.find((c) => c.id === idCadeau);
      if (!existant) { ctx.naviguer(retour); return; }
      dessine = true;
      formulaire(evenement, existant);
    }, ctx.signalerErreur);
  });
  return () => { arretListes(); arretCadeaux(); };
}
