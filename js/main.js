import { configuration } from './config.js';
import { creerDepot } from './data.js';
import { el, messageErreur } from './dom.js';
import * as login from './views/login.js';
import * as evenements from './views/evenements.js';
import * as evenementForm from './views/evenement-form.js';
import * as membres from './views/membres.js';
import * as tableau from './views/tableau.js';
import * as recap from './views/recap.js';
import * as cadeauForm from './views/cadeau-form.js';

const ROUTES = [
  [/^$/, evenements],
  [/^membres$/, membres],
  [/^evenement-form\/(?<id>[^/]+)$/, evenementForm],
  [/^e\/(?<id>[^/]+)$/, tableau],
  [/^e\/(?<id>[^/]+)\/recap$/, recap],
  [/^e\/(?<id>[^/]+)\/cadeau\/(?<cadeau>[^/]+)$/, cadeauForm],
];

const racine = document.getElementById('app');
const abonnes = new Set();
let arretsDonnees = [];
let nettoyerVue = null;
let ctx = null;

function quitterVue() {
  nettoyerVue?.();
  nettoyerVue = null;
  document.querySelector('dialog')?.remove();
}

function afficherRoute() {
  if (!ctx) return;
  quitterVue();
  const chemin = location.hash.replace(/^#\/?/, '');
  for (const [motif, vue] of ROUTES) {
    const trouve = motif.exec(chemin);
    if (trouve) {
      const conteneur = el('div');
      racine.replaceChildren(conteneur);
      nettoyerVue = vue.afficher(conteneur, ctx, trouve.groups ?? {});
      window.scrollTo(0, 0);
      return;
    }
  }
  location.replace('#/');
}

function ouvrirSession(depot, session) {
  arretsDonnees.forEach((arret) => arret());
  arretsDonnees = [];
  quitterVue();
  abonnes.clear();
  ctx = null;

  if (!session) {
    const conteneur = el('div');
    racine.replaceChildren(conteneur);
    nettoyerVue = login.afficher(conteneur, { depot });
    return;
  }
  if (session.role !== 'admin') {
    const reessayer = () => location.reload();
    if (session.erreur) window.addEventListener('online', reessayer, { once: true });
    racine.replaceChildren(
      el('p', { class: 'alerte' }, session.erreur ? messageErreur(session.erreur) : 'Ce compte n’a pas accès.'),
      el('button', { class: 'large', onclick: reessayer }, 'Réessayer'),
      el('button', { class: 'large secondaire', onclick: () => depot.deconnecter() }, 'Se déconnecter'));
    return;
  }

  const etat = { membres: null, evenements: null, roles: null };
  ctx = {
    depot,
    session,
    etat,
    surChangement(fn) { abonnes.add(fn); return () => abonnes.delete(fn); },
    naviguer(hash) { location.hash = hash; },
    signalerErreur(erreur) {
      racine.prepend(el('p', { class: 'alerte', role: 'alert' }, messageErreur(erreur)));
    },
  };
  const recevoir = (cle) => (liste) => {
    etat[cle] = liste;
    [...abonnes].forEach((fn) => fn());
  };
  arretsDonnees = [
    depot.observerMembres(recevoir('membres'), ctx.signalerErreur),
    depot.observerEvenements(recevoir('evenements'), ctx.signalerErreur),
    depot.observerRoles(recevoir('roles'), ctx.signalerErreur),
  ];
  afficherRoute();
}

// Un fichier ou une image lâché sur la page serait ouvert par le navigateur à la place de
// l'application. Les champs de saisie gardent leur comportement (coller un lien par glisser).
function bloquerDepot(e) {
  const types = e.dataTransfer?.types ?? [];
  if (!types.includes('Files') && !types.includes('text/uri-list')) return;
  if (types.includes('application/x-cadeau') || e.target.closest?.('input, textarea')) return;
  e.preventDefault();
  if (e.type === 'dragover') e.dataTransfer.dropEffect = 'none';
}
document.addEventListener('dragover', bloquerDepot);
document.addEventListener('drop', bloquerDepot);

const config = configuration(location.hostname);
if (!config.firebase.apiKey) {
  racine.replaceChildren(el('p', { class: 'alerte' }, 'Application non configurée : voir le fichier README.'));
} else {
  const depot = creerDepot({ ...config, enLigne: () => navigator.onLine });
  window.addEventListener('hashchange', afficherRoute);
  depot.observerSession((session) => ouvrirSession(depot, session));
}
