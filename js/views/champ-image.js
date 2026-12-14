// Image d'un cadeau ou d'une idée : un lien https, ou un fichier choisi sur l'appareil.
import { el, messageErreur } from '../dom.js';
import { reduireImage } from '../photo.js';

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

  const montrer = () => {
    retirer.hidden = !image;
    apercu.replaceChildren();
    if (!image || !/^(https:\/\/|data:image\/jpeg)/i.test(image)) return;
    const vue = el('img', { src: image, alt: 'Aperçu', referrerpolicy: 'no-referrer' });
    vue.addEventListener('error', () => vue.replaceWith(el('span', { class: 'discret' }, 'Image introuvable à cette adresse.')));
    apercu.append(vue);
  };

  lien.addEventListener('change', () => { image = lien.value.trim() || null; montrer(); });
  retirer.addEventListener('click', () => { choix += 1; enCours = false; image = null; lien.value = ''; montrer(); });
  fichier.addEventListener('change', async () => {
    const [choisi] = fichier.files;
    fichier.value = '';
    if (!choisi) return;
    choix += 1;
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
  return {
    element: el('div', {},
      el('label', {}, 'Image (lien copié sur internet)', lien),
      el('div', { class: 'ligne gauche' }, choisir, retirer, fichier),
      apercu, erreur),
    valeur: () => {
      if (enCours) throw new Error('L’image est encore en préparation.');
      // Un lien saisi puis validé avec Entrée n'a pas déclenché « change ».
      return lien.value.trim() || (image?.startsWith('data:') ? image : null);
    },
  };
}
