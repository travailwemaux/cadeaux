// Fiche de remboursement d'un cadeau : ce que doit chaque participant, et ce qui est déjà rendu.
import { el, zoneErreur, executer, ouvrirFenetre } from '../dom.js';
import { COMMUN, formatEuros, parentsDe } from '../domain.js';
import { partsARembourser } from '../dettes.js';
import { prenomDe } from './commun.js';

const jourFr = (date) => new Date(date).toLocaleDateString('fr-FR', { dateStyle: 'long' });

export function ouvrirFenetreRemboursement(ctx, cadeauId) {
  const parents = parentsDe(ctx.etat.roles);
  const initial = ctx.etat.cadeaux.find((c) => c.id === cadeauId);
  if (!initial) return;
  const erreur = zoneErreur();
  const resume = el('p', { class: 'discret', role: 'status' });
  // Ce qui est affiché : les cases suivent l'enregistrement, pas l'inverse.
  const rembourses = { ...(initial.rembourses ?? {}) };
  const parts = partsARembourser(initial, parents);
  const payeur = initial.payeurId === COMMUN ? 'le compte commun' : prenomDe(ctx, initial.payeurId);

  const actualiser = () => {
    const restant = parts.filter((p) => !rembourses[p.id]).reduce((total, p) => total + p.montantCentimes, 0);
    resume.textContent = parts.length === 0 ? ''
      : restant ? `Reste à rembourser : ${formatEuros(restant)}` : 'Tout est remboursé.';
  };

  const lignes = parts.map((p) => {
    const jour = el('span', { class: 'discret' });
    const montrer = () => { jour.textContent = rembourses[p.id] ? `le ${jourFr(rembourses[p.id])}` : ''; };
    const coche = el('input', { type: 'checkbox', checked: Boolean(rembourses[p.id]) });
    coche.addEventListener('change', () => {
      const voulu = coche.checked;
      executer(coche, erreur, async () => {
        if (!ctx.etat.cadeaux.some((c) => c.id === cadeauId)) throw new Error('Ce cadeau vient d’être supprimé.');
        try {
          await ctx.depot.marquerRembourses([{ cadeauId, membreId: p.id, rembourse: voulu }]);
        } catch (e) {
          coche.checked = !voulu;
          throw e;
        }
        if (voulu) rembourses[p.id] = new Date().toISOString(); else delete rembourses[p.id];
        montrer();
        actualiser();
      });
    });
    montrer();
    return el('div', { class: 'carte ligne-argent' },
      el('label', { class: 'coche texte' }, coche, el('span', {}, prenomDe(ctx, p.id), ' ', jour)),
      el('strong', {}, formatEuros(p.montantCentimes)));
  });
  actualiser();

  const { fermer } = ouvrirFenetre(initial.libelle,
    el('p', { class: 'discret' },
      `Payé par ${payeur}${initial.prixCentimes ? ` · ${formatEuros(initial.prixCentimes)}` : ''}`),
    ...(lignes.length ? lignes : [el('p', { class: 'discret' }, 'Personne n’a de part à rembourser pour ce cadeau.')]),
    resume, erreur,
    el('div', { class: 'ligne' }, el('button', { type: 'button', onclick: () => fermer() }, 'Fermer')));
}
