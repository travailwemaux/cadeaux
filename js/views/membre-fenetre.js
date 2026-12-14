// Fenêtre « Ajouter » ou « Modifier » un membre.
import { el, zoneErreur, executer, messageErreur } from '../dom.js';
import { erreurMembre, membreIdDepuisPrenom } from '../domain.js';
import { reduirePhoto } from '../photo.js';
import { rond } from './portrait.js';

export function ouvrirFenetreMembre(ctx, membre) {
  let photo; // undefined : inchangée ; texte : nouvelle ; null : retirée.
  let idTente = null;
  let choix = 0;

  const erreur = zoneErreur();
  const prenom = el('input', { type: 'text', maxlength: 40, autocomplete: 'off', value: membre?.prenom ?? '' });
  const apercu = el('div', { class: 'apercu' });
  const fichier = el('input', { type: 'file', accept: 'image/*', hidden: true });
  const choisir = el('button', { type: 'button', class: 'secondaire', onclick: () => fichier.click() }, 'Choisir une image');
  const retirer = el('button', { type: 'button', class: 'lien' }, 'Retirer la photo');
  const enregistrer = el('button', { type: 'submit' }, 'Enregistrer');

  const photoActuelle = () => (photo === undefined ? membre?.photo ?? null : photo);
  const montrer = () => {
    apercu.replaceChildren(rond({ id: membre?.id ?? '', prenom: prenom.value, photo: photoActuelle() }, 'grand'));
    retirer.hidden = !photoActuelle();
  };

  const fermer = () => { dialogue.close(); dialogue.remove(); };

  fichier.addEventListener('change', async () => {
    const [choisi] = fichier.files;
    fichier.value = ''; // pour pouvoir rechoisir le même fichier
    if (!choisi) return;
    choix += 1;
    const numero = choix;
    erreur.textContent = '';
    enregistrer.disabled = true;
    try {
      const reduite = await reduirePhoto(choisi);
      if (numero === choix) photo = reduite;
    } catch (e) {
      if (numero === choix) erreur.textContent = messageErreur(e);
    }
    if (numero !== choix) return;
    enregistrer.disabled = false;
    montrer();
  });
  retirer.addEventListener('click', () => { photo = null; montrer(); });
  prenom.addEventListener('input', montrer);

  const dialogue = el('dialog', { 'aria-labelledby': 'titre-fenetre', oncancel: (e) => { e.preventDefault(); fermer(); } },
    el('form', {
      onsubmit: (e) => {
        e.preventDefault();
        executer(enregistrer, erreur, async () => {
          const texte = prenom.value.trim();
          const { membres } = ctx.etat;
          // Un essai resté en attente figure déjà dans la liste : on le reprend, pour ne pas créer
          // deux membres. Sinon rien n'a été écrit, et l'identifiant suit le prénom corrigé.
          const id = membre?.id ?? (membres.some((m) => m.id === idTente)
            ? idTente
            : membreIdDepuisPrenom(texte, membres.map((m) => m.id)));
          const refus = erreurMembre({ prenom: texte, id, existant: Boolean(membre) }, membres);
          if (refus) throw new Error(refus);
          idTente = id;
          await ctx.depot.enregistrerMembre(id, { prenom: texte, photo });
          fermer();
        });
      },
    },
    el('h2', { id: 'titre-fenetre' }, membre ? 'Modifier un membre' : 'Ajouter un membre'),
    el('div', { class: 'choix-photo' }, apercu, el('div', {}, choisir, retirer), fichier),
    el('label', {}, 'Prénom', prenom),
    erreur,
    el('div', { class: 'ligne' },
      el('button', { type: 'button', class: 'secondaire', onclick: fermer }, 'Annuler'),
      enregistrer)));

  montrer();
  document.body.append(dialogue);
  dialogue.showModal();
  prenom.focus();
}
