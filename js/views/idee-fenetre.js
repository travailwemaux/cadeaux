// Fenêtre « Ajouter » ou « Modifier » une idée cadeau.
import { el, zoneErreur, executer, confirmer, ouvrirFenetre } from '../dom.js';
import { COMMUN, parsePrix, formatEuros, validerIdee } from '../domain.js';
import { cadeauRetenant } from '../idees.js';
import { trierParPrenom } from './commun.js';
import { champImage } from './champ-image.js';

export function ouvrirFenetreIdee(ctx, idee, membreInitial = '') {
  // Fixé à l'ouverture : un nouvel essai réécrit la même idée.
  const id = idee?.id ?? ctx.depot.nouvelId('idees');
  const erreur = zoneErreur();
  const pour = el('select', {},
    el('option', { value: '' }, '— Personne (à offrir) —'),
    trierParPrenom(ctx.etat.membres).map((m) => el('option', { value: m.id }, m.prenom)));
  pour.value = idee?.membreId ?? membreInitial;
  const libelle = el('input', { type: 'text', maxlength: 80, value: idee?.libelle ?? '' });
  const prix = el('input', {
    type: 'text', inputmode: 'decimal', placeholder: '45 €',
    value: idee?.prixCentimes ? formatEuros(idee.prixCentimes) : '',
  });
  const acheteur = el('select', {},
    el('option', { value: '' }, '— Personne (à acheter) —'),
    el('option', { value: COMMUN }, 'Compte commun'),
    trierParPrenom(ctx.etat.membres).map((m) => el('option', { value: m.id }, m.prenom)));
  acheteur.value = idee?.payeurId ?? '';
  // Une idée déjà placée dans un événement : c'est le cadeau qui fait foi.
  const retenue = Boolean(idee && cadeauRetenant(idee.id, ctx.etat.cadeaux));
  acheteur.disabled = retenue;
  const image = champImage(idee?.imageUrl);
  const enregistrer = el('button', { type: 'submit' }, 'Enregistrer');
  const supprimer = idee && el('button', { type: 'button', class: 'lien danger pousse' }, 'Supprimer');
  const annuler = el('button', { type: 'button', class: 'secondaire' }, 'Annuler');

  const verifierPresente = () => {
    if (idee && !ctx.etat.idees.some((i) => i.id === idee.id)) throw new Error('Cette idée vient d’être supprimée.');
  };

  const { fermer } = ouvrirFenetre(idee ? 'Modifier l’idée' : 'Ajouter une idée',
    el('form', {
      novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        executer(enregistrer, erreur, async () => {
          const imageUrl = await image.valeur();
          verifierPresente();
          const donnees = {
            membreId: pour.value, libelle: libelle.value.trim(),
            prixCentimes: parsePrix(prix.value), imageUrl, payeurId: acheteur.value || null,
          };
          const erreurs = validerIdee(donnees, ctx.etat.membres);
          if (erreurs.length) throw new Error(erreurs.join(' '));
          // Le libellé suit : l'événement montre celui de l'idée.
          const issus = idee ? ctx.etat.cadeaux.filter((c) => c.ideeId === idee.id).map((c) => c.id) : [];
          await ctx.depot.enregistrerIdee(id, donnees, issus);
          fermer();
        });
      },
    },
    el('label', {}, 'Pour', pour),
    el('label', {}, 'Libellé', libelle),
    el('label', {}, 'Prix (obligatoire si acheté)', prix),
    el('label', {}, 'Acheteur', acheteur),
    retenue && el('p', { class: 'discret' }, 'Cette idée est retenue : indiquez l’acheteur sur la fiche du cadeau.'),
    image.element,
    erreur,
    el('div', { class: 'ligne' }, supprimer, annuler, enregistrer)));

  annuler.addEventListener('click', fermer);
  supprimer?.addEventListener('click', () => executer(supprimer, erreur, async () => {
    if (!await confirmer(`Supprimer « ${idee.libelle} » ?`, 'Supprimer')) return;
    await ctx.depot.supprimerIdee(idee.id);
    fermer();
  }));
}
