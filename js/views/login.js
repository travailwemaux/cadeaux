import { el, zoneErreur, executer } from '../dom.js';

export function afficher(racine, { depot }) {
  const email = el('input', { type: 'email', autocomplete: 'username', required: true });
  const motDePasse = el('input', { type: 'password', autocomplete: 'current-password', required: true });
  const bouton = el('button', { type: 'submit', class: 'large' }, 'Se connecter');
  const erreur = zoneErreur();
  racine.append(el('main', { class: 'accueil' },
    el('header', { class: 'bandeau' },
      el('div', { class: 'rond-cadeau', 'aria-hidden': 'true' }, '🎁'),
      el('h1', {}, 'Cadeaux')),
    el('form', {
      class: 'carte',
      onsubmit: (e) => {
        e.preventDefault();
        executer(bouton, erreur, () => depot.connecter(email.value.trim(), motDePasse.value));
      },
    },
    el('h2', {}, 'Se connecter'),
    el('label', {}, 'Adresse e-mail', email),
    el('label', {}, 'Mot de passe', motDePasse),
    erreur,
    bouton)));
  return () => {};
}
