import { el, zoneErreur, executer } from '../dom.js';

export function afficher(racine, { depot }) {
  const email = el('input', { type: 'email', autocomplete: 'username', required: true });
  const motDePasse = el('input', { type: 'password', autocomplete: 'current-password', required: true });
  const bouton = el('button', { type: 'submit', class: 'large' }, 'Se connecter');
  const erreur = zoneErreur();
  racine.append(
    el('header', {}, el('h1', {}, '🎁 Cadeaux')),
    el('form', {
      onsubmit: (e) => {
        e.preventDefault();
        executer(bouton, erreur, () => depot.connecter(email.value.trim(), motDePasse.value));
      },
    },
    el('label', {}, 'Adresse e-mail', email),
    el('label', {}, 'Mot de passe', motDePasse),
    erreur,
    bouton));
  return () => {};
}
