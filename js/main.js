import { configuration } from './config.js';
import { creerDepot } from './data.js';
import { el, messageErreur } from './dom.js';
import { creerCoquille } from './coquille.js';
import * as login from './views/login.js';
import * as membres from './views/membres.js';

const ROUTES = { membres };
const PAGE_PAR_DEFAUT = 'membres';

const racine = document.getElementById('app');
const abonnes = new Set();
let arretsDonnees = [];
let nettoyerVue = null;
let coquille = null;
let ctx = null;

function quitterVue() {
  nettoyerVue?.();
  nettoyerVue = null;
  document.querySelector('dialog')?.remove();
}

function afficherRoute() {
  if (!ctx) return;
  const chemin = location.hash.replace(/^#\/?/, '');
  if (!Object.hasOwn(ROUTES, chemin)) {
    location.replace(`#/${PAGE_PAR_DEFAUT}`);
    return;
  }
  quitterVue();
  const conteneur = el('div');
  coquille.contenu.replaceChildren(conteneur);
  coquille.fermerMenu();
  nettoyerVue = ROUTES[chemin].afficher(conteneur, ctx);
  window.scrollTo(0, 0);
}

function ouvrirSession(depot, session) {
  arretsDonnees.forEach((arret) => arret());
  arretsDonnees = [];
  quitterVue();
  abonnes.clear();
  coquille = null;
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
    racine.replaceChildren(el('main', { class: 'accueil' },
      el('div', { class: 'carte' },
        el('p', { class: 'alerte' }, session.erreur ? messageErreur(session.erreur) : 'Ce compte n’a pas accès.'),
        el('button', { type: 'button', class: 'large', onclick: reessayer }, 'Réessayer'),
        el('button', { type: 'button', class: 'large secondaire', onclick: () => depot.deconnecter() }, 'Se déconnecter'))));
    return;
  }

  coquille = creerCoquille({ deconnecter: () => depot.deconnecter() });
  racine.replaceChildren(coquille.noeud);
  const etat = { membres: null, evenements: null, roles: null };
  ctx = {
    depot,
    session,
    etat,
    surChangement(fn) { abonnes.add(fn); return () => abonnes.delete(fn); },
    signalerErreur(erreur) {
      coquille?.contenu.prepend(el('p', { class: 'alerte', role: 'alert' }, messageErreur(erreur)));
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
  if (e.target.closest?.('input:not([type="file"]), textarea')) return;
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
