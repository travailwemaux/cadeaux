// Construction de l'interface. Les textes sont toujours ajoutés comme du texte.

export function el(tag, attributs = {}, ...enfants) {
  const noeud = document.createElement(tag);
  for (const [nom, valeur] of Object.entries(attributs)) {
    if (valeur === null || valeur === undefined || valeur === false) continue;
    if (nom.startsWith('on')) noeud.addEventListener(nom.slice(2), valeur);
    else if (nom === 'value' || nom === 'checked') noeud[nom] = valeur;
    else noeud.setAttribute(nom, valeur === true ? '' : valeur);
  }
  noeud.append(...enfants.flat().filter((e) => e !== null && e !== undefined && e !== false));
  return noeud;
}

export function messageErreur(erreur) {
  const code = erreur?.code ?? '';
  if (['auth/invalid-credential', 'auth/invalid-email', 'auth/missing-password', 'auth/user-not-found', 'auth/wrong-password'].includes(code)) {
    return 'Adresse ou mot de passe incorrect.';
  }
  if (code === 'auth/too-many-requests') return 'Trop d’essais. Réessayez dans quelques minutes.';
  if (code === 'auth/network-request-failed' || code === 'unavailable') return 'Pas de connexion.';
  if (code === 'permission-denied') return 'Action non autorisée.';
  return erreur?.message ?? 'Une erreur est survenue.';
}

export const zoneErreur = () => el('p', { class: 'erreur', role: 'alert' });

// Exécute une action en désactivant le bouton, et affiche l'échec éventuel.
export async function executer(bouton, zone, action) {
  bouton.disabled = true;
  zone.textContent = '';
  try {
    await action();
  } catch (erreur) {
    zone.textContent = messageErreur(erreur);
  } finally {
    bouton.disabled = false;
  }
}

export function confirmer(question, libelle = 'Confirmer') {
  return new Promise((resoudre) => {
    const fermer = (reponse) => { dialogue.close(); dialogue.remove(); resoudre(reponse); };
    const dialogue = el('dialog', { oncancel: (e) => { e.preventDefault(); fermer(false); } },
      el('p', {}, question),
      el('div', { class: 'ligne' },
        el('button', { type: 'button', class: 'secondaire', onclick: () => fermer(false) }, 'Annuler'),
        el('button', { type: 'button', onclick: () => fermer(true) }, libelle)));
    document.body.append(dialogue);
    dialogue.showModal();
  });
}

// Fenêtre modale avec un titre ; Échap la ferme.
export function ouvrirFenetre(titre, ...contenu) {
  const fermer = () => { dialogue.close(); dialogue.remove(); };
  const dialogue = el('dialog', { 'aria-label': titre, oncancel: (e) => { e.preventDefault(); fermer(); } },
    el('h2', {}, titre), ...contenu);
  document.body.append(dialogue);
  dialogue.showModal();
  return { dialogue, fermer };
}
