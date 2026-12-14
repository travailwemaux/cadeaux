import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePrix, formatEuros, partager, soldes, lignesPour,
  membreIdDepuisPrenom, prenomPris, validerCadeau, visiblePour, comptesDe, membreUtilise,
  retraitsImpossibles, grouperParBeneficiaire, parentsDe, validerEvenement, partsDe, normaliserParts, phraseSolde, problemeRoles, cadeauxMalMarques,
} from '../js/domain.js';

const c = (o) => ({ beneficiaireId: 'noe', prixCentimes: null, acheteurId: null, rembourseurs: [], ...o });

test('lit les prix saisis', () => {
  for (const [t, v] of [['45', 4500], ['45,50', 4550], ['45.5', 4550], ['45 €', 4500], [' 1 200 ', 120000], ['1\u202f200,05 €', 120005], ['', null], ['   ', null]])
    assert.equal(parsePrix(t), v, t);
  for (const t of ['abc', '-5', '0', '1,234', '€']) assert.throws(() => parsePrix(t), /Prix invalide/, t);
});

test('affiche les euros', () => {
  assert.equal(formatEuros(4500), '45 €');
  assert.equal(formatEuros(2250), '22,50 €');
  assert.equal(formatEuros(5), '0,05 €');
});

test('partage à parts égales, centimes restants dans l’ordre des ids', () => {
  assert.deepEqual(partager(1000, ['c', 'a', 'b']), { a: 334, b: 333, c: 333 });
  assert.deepEqual(partager(1000, []), {});
});

test('compense par paire et ignore les cadeaux non achetés', () => {
  const s = soldes([
    c({ prixCentimes: 4500, acheteurId: 'paul', rembourseurs: ['paul', 'marie'] }),
    c({ prixCentimes: 1000, acheteurId: 'marie', rembourseurs: ['paul'] }),
    c({ prixCentimes: null, acheteurId: null, rembourseurs: ['marie'] }),
  ], []);
  assert.deepEqual(s, [{ deId: 'marie', aId: 'paul', montantCentimes: 1250 }]);
});

test('un remboursement solde, puis le solde s’inverse si le cadeau est supprimé', () => {
  const cadeau = c({ prixCentimes: 2000, acheteurId: 'a', rembourseurs: ['b'] });
  const paye = [{ deId: 'b', aId: 'a', montantCentimes: 2000 }];
  assert.deepEqual(soldes([cadeau], paye), []);
  assert.deepEqual(soldes([], paye), [{ deId: 'a', aId: 'b', montantCentimes: 2000 }]);
});

test('chacun ne voit que ses lignes, identiques avec ou sans ses propres cadeaux', () => {
  const pourAlixrlotte = c({ beneficiaireId: 'alix', prixCentimes: 3000, acheteurId: 'sacha', rembourseurs: ['rosa'] });
  const autre = c({ prixCentimes: 2000, acheteurId: 'sacha', rembourseurs: ['alix'] });
  const alix = { role: 'admin', membreId: 'alix' };
  assert.deepEqual(lignesPour(soldes([pourAlixrlotte, autre], []), alix), lignesPour(soldes([autre], []), alix));
  assert.equal(lignesPour(soldes([pourAlixrlotte, autre], []), { role: 'admin', membreId: 'sacha' }).length, 2);
  assert.equal(lignesPour(soldes([pourAlixrlotte, autre], []), { role: 'admin', membreId: 'lina' }).length, 0);
});

test('identifiant stable', () => {
  assert.equal(membreIdDepuisPrenom('Alix', []), 'alix');
  assert.equal(membreIdDepuisPrenom('  Éloïse Anne ', []), 'eloise-anne');
  assert.equal(membreIdDepuisPrenom('Noé', ['noe', 'noe-2']), 'noe-3');
  assert.equal(membreIdDepuisPrenom('!!!', []), 'membre');
  assert.equal(prenomPris(' NOE ', [{ id: 'x', prenom: 'Noé' }]), true);
  assert.equal(prenomPris('Noé', [{ id: 'x', prenom: 'Noé' }], 'x'), false);
});

test('surprise : un cadeau n’est visible que des comptes qui n’en sont pas bénéficiaires', () => {
  const comptes = comptesDe([{ role: 'admin', membreId: 'sacha' }, { role: 'admin', membreId: 'alix' }]);
  assert.deepEqual(comptes, ['alix', 'sacha']);
  assert.deepEqual(visiblePour({ beneficiaireId: 'alix' }, comptes), ['sacha']);
  assert.deepEqual(visiblePour({ beneficiaireId: 'noe' }, comptes), ['alix', 'sacha']);
});

test('cadeaux groupés par bénéficiaire, dans l’ordre des prénoms puis des libellés', () => {
  const membres = [{ id: 'z', prenom: 'Élise' }, { id: 'a', prenom: 'Zoé' }];
  const groupes = grouperParBeneficiaire([
    { id: '1', beneficiaireId: 'a', libelle: 'Vélo' },
    { id: '2', beneficiaireId: 'z', libelle: 'Puzzle' },
    { id: '3', beneficiaireId: 'z', libelle: 'Écharpe' },
  ], membres);
  assert.deepEqual(groupes.map((g) => [g.prenom, g.cadeaux.map((x) => x.id)]), [['Élise', ['3', '2']], ['Zoé', ['1']]]);
});

test('phrase d’un solde, selon qui regarde', () => {
  const solde = { deId: 'c', aId: 'n', montantCentimes: 2250 };
  const nom = (id) => ({ c: 'Alix', n: 'Sacha' })[id];
  assert.equal(phraseSolde(solde, { membreId: 'c' }, nom), 'Vous devez 22,50 € à Sacha');
  assert.equal(phraseSolde(solde, { membreId: 'n' }, nom), 'Alix vous doit 22,50 €');
});

test('des rôles mal saisis bloquent la saisie des cadeaux', () => {
  const membres = [{ id: 'alix' }, { id: 'sacha' }];
  const n = { role: 'admin', membreId: 'sacha' };
  const ch = { role: 'admin', membreId: 'alix' };
  assert.equal(problemeRoles([n, ch], membres), null);
  assert.equal(problemeRoles([n], membres), null);
  assert.match(problemeRoles([n, { ...ch, role: 'Admin' }], membres), /Rôle inconnu.*Admin/);
  assert.match(problemeRoles([n, { ...ch, membreId: 'Alix' }], membres), /identifiant : Alix.*alix, sacha/);
  assert.match(problemeRoles([n, { ...ch, membreId: 'sacha' }], membres), /même « membreId »/);
  assert.match(problemeRoles([n, { role: 'admin' }], membres), /\(vide\)/);
});

test('repère les cadeaux dont la visibilité ne correspond plus aux comptes', () => {
  const comptes = ['alix', 'sacha'];
  const cadeaux = [
    { id: '1', beneficiaireId: 'alix', visiblePour: ['alix', 'sacha'] },
    { id: '2', beneficiaireId: 'noe', visiblePour: ['sacha'] },
    { id: '3', beneficiaireId: 'noe', visiblePour: ['sacha', 'alix'] },
  ];
  assert.deepEqual(cadeauxMalMarques(cadeaux, comptes).map((c) => [c.id, c.visiblePour]), [['1', ['sacha']], ['2', comptes]]);
});

const ev = { id: 'noel', nom: 'Noël', enfants: ['leo', 'julie'], participants: ['nicolas', 'charlotte', 'mamie'] };
const parents = ['charlotte', 'nicolas'];
const ok = { libelle: 'Lego', prixCentimes: 4500, imageUrl: null, payeurId: 'commun',
  enfants: ['leo'], participants: ['mamie', 'nicolas'], parts: null };

test('les parents sont les membres reliés aux comptes', () => {
  assert.deepEqual(parentsDe([{ role: 'admin', membreId: 'nicolas' }, { role: 'admin', membreId: 'charlotte' }, { role: 'x', membreId: 'z' }]), parents);
});

test('cadeau : libellé seul suffit, puis chaque refus', () => {
  assert.deepEqual(validerCadeau(ok, ev, parents), []);
  assert.deepEqual(validerCadeau({ ...ok, prixCentimes: null, payeurId: null, enfants: [], participants: [] }, ev, parents), []);
  assert.deepEqual(validerCadeau({ ...ok, payeurId: 'charlotte' }, { ...ev, participants: ['mamie', 'nicolas'] }, parents), []);
  for (const [modif, motif] of [
    [{ libelle: ' ' }, /libellé/i], [{ prixCentimes: null }, /prix/i], [{ enfants: ['zoe'] }, /enfant/i],
    [{ participants: ['zoe'] }, /participant/i], [{ payeurId: 'zoe' }, /payé/i],
    [{ parts: { mamie: 1000, nicolas: 1000 } }, /somme/i], [{ parts: { mamie: 4500 } }, /somme|parts/i],
    [{ imageUrl: 'http://x.fr/a.png' }, /https/], [{ imageUrl: `https://x.fr/${'a'.repeat(3000)}` }, /trop long/],
  ]) assert.match(validerCadeau({ ...ok, ...modif }, ev, parents).join(' '), motif, JSON.stringify(modif).slice(0, 60));
});

test('parts : égales par défaut, personnalisées si cohérentes, sinon égales', () => {
  assert.deepEqual(partsDe(ok), { mamie: 2250, nicolas: 2250 });
  assert.deepEqual(partsDe({ ...ok, parts: { mamie: 3500, nicolas: 1000 } }), { mamie: 3500, nicolas: 1000 });
  assert.deepEqual(partsDe({ ...ok, parts: { mamie: 4500 } }), { mamie: 2250, nicolas: 2250 });
  assert.deepEqual(partsDe({ ...ok, parts: { mamie: 100, nicolas: 100 } }), { mamie: 2250, nicolas: 2250 });
  assert.equal(partsDe({ ...ok, prixCentimes: null }), null);
  assert.equal(partsDe({ ...ok, participants: [] }), null);
  assert.equal(normaliserParts({ mamie: 2250, nicolas: 2250 }, 4500, ['nicolas', 'mamie']), null);
  assert.deepEqual(normaliserParts({ mamie: 3500, nicolas: 1000 }, 4500, ['nicolas', 'mamie']), { mamie: 3500, nicolas: 1000 });
});

test('événement : un nom, au moins un enfant, des participants adultes', () => {
  const membres = [{ id: 'leo', type: 'enfant' }, { id: 'mamie', type: 'adulte' }];
  const bon = { nom: 'Noël', enfants: ['leo'], participants: ['mamie'] };
  assert.deepEqual(validerEvenement(bon, membres), []);
  assert.match(validerEvenement({ ...bon, nom: '' }, membres).join(' '), /nom/i);
  assert.match(validerEvenement({ ...bon, enfants: [] }, membres).join(' '), /enfant/i);
  assert.match(validerEvenement({ ...bon, participants: ['leo'] }, membres).join(' '), /participant/i);
});

test('retraits et suppressions bloqués quand le membre est utilisé', () => {
  const cadeaux = [{ ...ok, evenementId: 'noel', payeurId: 'charlotte' }, { ...ok, evenementId: 'autre', enfants: ['julie'] }];
  const regl = [{ evenementId: 'noel', deId: 'julie', aId: 'commun' }];
  const sans = (nouveau) => retraitsImpossibles(ev, nouveau, cadeaux, [], parents);
  assert.deepEqual(sans({ enfants: ['julie'], participants: ['charlotte'] }), ['leo', 'mamie', 'nicolas']);
  assert.deepEqual(sans({ enfants: ['leo'], participants: ['mamie', 'nicolas'] }), []);
  assert.deepEqual(retraitsImpossibles(ev, { enfants: ['leo'], participants: ev.participants }, [], regl, parents), ['julie']);
  const vide = { evenements: [], cadeaux: [], reglements: [], roles: [] };
  assert.equal(membreUtilise('m', vide), false);
  const c = { enfants: [], participants: [], payeurId: null };
  for (const usage of [{ evenements: [{ enfants: ['m'], participants: [] }] }, { evenements: [{ enfants: [], participants: ['m'] }] },
    { cadeaux: [{ ...c, enfants: ['m'] }] }, { cadeaux: [{ ...c, participants: ['m'] }] }, { cadeaux: [{ ...c, payeurId: 'm' }] },
    { reglements: [{ deId: 'm' }] }, { reglements: [{ aId: 'm' }] }, { roles: [{ membreId: 'm' }] }]) {
    assert.equal(membreUtilise('m', { ...vide, ...usage }), true, JSON.stringify(usage));
  }
});

test('l’identifiant « commun » est réservé', () => {
  assert.equal(membreIdDepuisPrenom('Commun', []), 'commun-2');
});
