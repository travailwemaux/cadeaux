import { configuration } from './config.js';
import { creerDepot } from './data.js';
import { el, messageErreur } from './dom.js';
import { creerCoquille } from './coquille.js';
import * as login from './views/login.js';
import * as membres from './views/membres.js';
import * as idees from './views/idees.js';
import * as evenements from './views/evenements.js';
import * as evenement from './views/evenement.js';
import * as depenses from './views/depenses.js';
import * as repartition from './views/repartition.js';
import * as tableau from './views/tableau.js';

// [adresse, vue, entrée du menu]
const ROUTES = [
  [/^tableau(\/(?<id>[^/]+))?$/, tableau, 'tableau'],
  [/^evenements$/, evenements, 'evenements'],
  [/^evenements\/(?<id>[^/]+)$/, evenement, 'evenements'],
  [/^evenements\/(?<id>[^/]+)\/depenses$/, depenses, 'evenements'],
  [/^evenements\/(?<id>[^/]+)\/repartition$/, repartition, 'evenements'],
  [/^idees$/, idees, 'idees'],
  [/^membres$/, membres, 'membres'],
];
const PAGE_PAR_DEFAUT = 'tableau';

const racine = document.getElementById('app');
const abonnes = new Set();
let arretsDonnees = [];
let nettoyerVue = null;
let coquille = null;
let ctx = null;

function quitterVue() {
  nettoyerVue?.();
  nettoyerVue = null;
  document.querySelectorAll('dialog').forEach((d) => d.remove());
}

function afficherRoute() {
  if (!ctx) return;
  const chemin = location.hash.replace(/^#\/?/, '');
  const route = ROUTES.find(([motif]) => motif.test(chemin));
  if (!route) {
    location.replace(`#/${PAGE_PAR_DEFAUT}`);
    return;
  }
  const [motif, vue, page] = route;
  quitterVue();
  const conteneur = el('div');
  coquille.contenu.replaceChildren(conteneur);
  coquille.fermerMenu();
  coquille.activer(page);
  nettoyerVue = vue.afficher(conteneur, ctx, motif.exec(chemin).groups ?? {});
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
  const etat = { membres: null, evenements: null, roles: null, idees: null, cadeaux: null };
  ctx = {
    depot,
    session,
    etat,
    surChangement(fn) { abonnes.add(fn); return () => abonnes.delete(fn); },
    naviguer(hash) { location.hash = hash; },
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
    depot.observerIdees(recevoir('idees'), ctx.signalerErreur),
    depot.observerCadeaux(recevoir('cadeaux'), ctx.signalerErreur),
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
