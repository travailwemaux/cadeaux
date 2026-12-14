// Image d'un cadeau ou d'une idée : un lien https (copié si possible), ou un fichier choisi sur l'appareil.
import { el, messageErreur } from '../dom.js';
import { reduireImage } from '../photo.js';
import { copierImage } from '../image-lien.js';

export function champImage(depart) {
  let image = depart ?? null;
  let choix = 0;
  let enCours = false;

  const lien = el('input', {
    type: 'url', placeholder: 'https://…', value: image && !image.startsWith('data:') ? image : '',
  });
  const fichier = el('input', { type: 'file', accept: 'image/*', hidden: true });
  const choisir = el('button', { type: 'button', class: 'secondaire', onclick: () => fichier.click() }, 'Choisir une image');
  const retirer = el('button', { type: 'button', class: 'lien' }, 'Retirer l’image');
  const apercu = el('div', { class: 'apercu-image' });
  const erreur = el('p', { class: 'erreur', role: 'alert' });
  const information = el('p', { class: 'discret', role: 'status' });
  // Dernier lien dont la copie a été demandée, et la copie en question.
  let demande = null;
  let copie = null;

  const montrer = () => {
    retirer.hidden = !image;
    apercu.replaceChildren();
    if (!image || !/^(https:\/\/|data:image\/jpeg)/i.test(image)) return;
    const vue = el('img', { src: image, alt: 'Aperçu', referrerpolicy: 'no-referrer' });
    vue.addEventListener('error', () => vue.replaceWith(el('span', { class: 'discret' }, 'Image introuvable à cette adresse.')));
    apercu.append(vue);
  };

  // Abandonne la copie ou la préparation en cours.
  const abandonner = () => { choix += 1; enCours = false; demande = null; information.textContent = ''; };

  const copierLien = () => {
    const adresse = lien.value.trim();
    if (!/^https:\/\//i.test(adresse)) return null;
    if (adresse === demande) return copie;
    abandonner();
    demande = adresse;
    const numero = choix;
    enCours = true;
    information.textContent = 'Copie de l’image…';
    copie = copierImage(adresse).then((copiee) => {
      if (numero !== choix) return;
      enCours = false;
      if (copiee) {
        image = copiee;
        lien.value = '';
        information.textContent = 'Image copiée : elle sera enregistrée avec la fiche.';
      } else {
        information.textContent = 'Copie impossible : seul le lien est gardé, l’image disparaîtra si le site la retire.';
      }
      montrer();
    });
    return copie;
  };

  lien.addEventListener('change', () => {
    abandonner();
    image = lien.value.trim() || null;
    montrer();
    copierLien();
  });
  retirer.addEventListener('click', () => { abandonner(); image = null; lien.value = ''; montrer(); });
  fichier.addEventListener('change', async () => {
    const [choisi] = fichier.files;
    fichier.value = '';
    if (!choisi) return;
    abandonner();
    const numero = choix;
    enCours = true;
    erreur.textContent = '';
    try {
      const reduite = await reduireImage(choisi);
      if (numero !== choix) return;
      image = reduite;
      lien.value = '';
    } catch (e) {
      if (numero !== choix) return;
      erreur.textContent = messageErreur(e);
    }
    enCours = false;
    montrer();
  });

  montrer();
  // Une image encore donnée par son lien est copiée à l'ouverture de la fiche.
  copierLien();
  return {
    element: el('div', {},
      el('label', {}, 'Image (lien copié sur internet)', lien),
      el('div', { class: 'ligne gauche' }, choisir, retirer, fichier),
      apercu, information, erreur),
    valeur: async () => {
      // Attend la copie ; la lance si le lien a été validé avec Entrée.
      await copierLien();
      if (enCours) throw new Error('L’image est encore en préparation.');
      return lien.value.trim() || (image?.startsWith('data:') ? image : null);
    },
  };
}
