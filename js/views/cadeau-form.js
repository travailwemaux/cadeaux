import { el, entete, zoneErreur, executer, confirmer } from '../dom.js';
import { parsePrix, formatEuros, validerCadeau, problemeRoles, comptesDe } from '../domain.js';
import { quandPret, trierParPrenom } from './commun.js';
import { vignette } from './elements.js';

export function afficher(racine, ctx, { id, cadeau: idCadeau }) {
  let arretCadeaux = () => {};
  const retour = `#/e/${id}`;

  const formulaire = (evenement, existant) => {
    // Créé à l'ouverture : un double appui réécrit le même document.
    const idFinal = existant?.id ?? ctx.depot.nouvelId('cadeaux');
    const membres = trierParPrenom(ctx.etat.membres);
    const erreur = zoneErreur();

    const libelle = el('input', { type: 'text', maxlength: 80, value: existant?.libelle ?? '' });
    const beneficiaire = el('select', {},
      el('option', { value: '' }, '— Choisir —'),
      membres.filter((m) => evenement.participants.includes(m.id) && m.id !== ctx.session.membreId).map((m) => el('option', { value: m.id }, m.prenom)));
    beneficiaire.value = existant?.beneficiaireId ?? '';
    const prix = el('input', {
      type: 'text', inputmode: 'decimal', placeholder: '45 €',
      value: existant?.prixCentimes ? formatEuros(existant.prixCentimes) : '',
    });
    const image = el('input', { type: 'url', placeholder: 'https://…', value: existant?.imageUrl ?? '' });
    const apercu = el('div', { class: 'apercu' });
    const montrerImage = () => {
      const url = image.value.trim();
      apercu.replaceChildren(...(url.startsWith('https://') ? [vignette(url)] : []));
    };
    image.addEventListener('change', montrerImage);
    montrerImage();

    const acheteur = el('select', {},
      el('option', { value: '' }, '— Personne (à acheter) —'),
      membres.map((m) => el('option', { value: m.id }, m.prenom)));
    acheteur.value = existant?.acheteurId ?? '';
    const cases = membres.map((m) => {
      const coche = el('input', { type: 'checkbox', checked: existant?.rembourseurs.includes(m.id) ?? false });
      return { id: m.id, coche, ligne: el('label', { class: 'coche' }, coche, m.prenom) };
    });

    // Le bénéficiaire ne peut ni acheter ni rembourser son cadeau.
    const exclure = () => {
      const exclu = beneficiaire.value;
      for (const option of acheteur.options) option.disabled = option.value !== '' && option.value === exclu;
      if (exclu && acheteur.value === exclu) acheteur.value = '';
      for (const c of cases) {
        c.ligne.hidden = c.id === exclu;
        if (c.id === exclu) c.coche.checked = false;
      }
    };
    beneficiaire.addEventListener('change', exclure);
    exclure();

    const bouton = el('button', { type: 'submit', class: 'large' }, 'Enregistrer');
    racine.append(
      entete(existant ? 'Modifier le cadeau' : 'Nouveau cadeau', { retour }),
      el('form', {
        novalidate: true,
        onsubmit: (e) => {
          e.preventDefault();
          executer(bouton, erreur, async () => {
            const probleme = problemeRoles(ctx.etat.roles, ctx.etat.membres);
            if (probleme) throw new Error(probleme);
            const donnees = {
              evenementId: id,
              libelle: libelle.value.trim(),
              beneficiaireId: beneficiaire.value,
              prixCentimes: parsePrix(prix.value),
              imageUrl: image.value.trim() || null,
              acheteurId: acheteur.value || null,
              rembourseurs: cases.filter((c) => c.coche.checked).map((c) => c.id),
            };
            const erreurs = validerCadeau(donnees, evenement, ctx.session.membreId);
            if (erreurs.length) throw new Error(erreurs.join(' '));
            const cites = [donnees.beneficiaireId, donnees.acheteurId, ...donnees.rembourseurs];
            const aMarquer = ctx.etat.membres.filter((m) => !m.reference && cites.includes(m.id)).map((m) => m.id);
            await ctx.depot.enregistrerCadeau(idFinal, donnees, comptesDe(ctx.etat.roles), aMarquer);
            ctx.naviguer(retour);
          });
        },
      },
      el('label', {}, 'Libellé', libelle),
      el('label', {}, 'Pour', beneficiaire),
      el('label', {}, 'Prix', prix),
      el('label', {}, 'Image (lien copié sur internet)', image),
      apercu,
      el('label', {}, 'Acheté par', acheteur),
      el('fieldset', {}, el('legend', {}, 'Remboursé par (à parts égales)'), cases.map((c) => c.ligne)),
      erreur,
      bouton));

    if (existant) {
      const supprimer = el('button', { type: 'button', class: 'danger large' }, 'Supprimer le cadeau');
      supprimer.addEventListener('click', () => executer(supprimer, erreur, async () => {
        if (!await confirmer(`Supprimer « ${existant.libelle} » ?`, 'Supprimer')) return;
        await ctx.depot.supprimerCadeau(existant.id);
        ctx.naviguer(retour);
      }));
      racine.append(supprimer);
    }
  };

  const arretListes = quandPret(ctx, () => {
    const evenement = ctx.etat.evenements.find((e) => e.id === id);
    if (!evenement) { ctx.naviguer('#/'); return; }
    if (idCadeau === 'nouveau') { formulaire(evenement, null); return; }
    let dessine = false;
    arretCadeaux = ctx.depot.observerCadeaux(ctx.session, id, (liste) => {
      if (dessine) return;
      const existant = liste.find((c) => c.id === idCadeau);
      if (!existant) { ctx.naviguer(retour); return; }
      dessine = true;
      formulaire(evenement, existant);
    }, ctx.signalerErreur);
  });
  return () => { arretListes(); arretCadeaux(); };
}
