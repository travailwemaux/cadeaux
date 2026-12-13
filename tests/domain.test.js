import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePrix, formatEuros, partager, soldes, lignesPour,
  membreIdDepuisPrenom, prenomPris, validerCadeau, visiblePour, comptesDe, membreUtilise,
  retraitsImpossibles, grouperParBeneficiaire, phraseSolde, problemeRoles, cadeauxMalMarques,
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

const ev = { participants: ['noe'] };
const ok = { libelle: 'Lego', beneficiaireId: 'noe', prixCentimes: 4500, imageUrl: null, acheteurId: 'paul', rembourseurs: ['marie'] };

test('cadeau valide, avec ou sans acheteur', () => {
  assert.deepEqual(validerCadeau(ok, ev, 'sacha'), []);
  assert.match(validerCadeau(ok, ev, 'noe').join(' '), /vous-même/);
  assert.deepEqual(validerCadeau({ ...ok, acheteurId: null, prixCentimes: null }, ev, 'sacha'), []);
  assert.deepEqual(validerCadeau({ ...ok, imageUrl: 'https://exemple.fr/a.png' }, ev, 'sacha'), []);
});

test('refus', () => {
  for (const [modif, motif] of [
    [{ libelle: '  ' }, /libellé/i], [{ beneficiaireId: 'zoe' }, /bénéficiaire/i],
    [{ prixCentimes: null }, /prix/i], [{ acheteurId: 'noe' }, /bénéficiaire/i],
    [{ rembourseurs: ['noe'] }, /bénéficiaire/i],
    [{ imageUrl: 'data:image/png;base64,AAAA' }, /https/], [{ imageUrl: 'http://x.fr/a.png' }, /https/],
    [{ imageUrl: `https://x.fr/${'a'.repeat(3000)}` }, /trop long/],
  ]) assert.match(validerCadeau({ ...ok, ...modif }, ev, 'sacha').join(' '), motif, JSON.stringify(modif).slice(0, 80));
});

test('surprise : un cadeau n’est visible que des comptes qui n’en sont pas bénéficiaires', () => {
  const comptes = comptesDe([{ role: 'admin', membreId: 'sacha' }, { role: 'admin', membreId: 'alix' }]);
  assert.deepEqual(comptes, ['alix', 'sacha']);
  assert.deepEqual(visiblePour({ beneficiaireId: 'alix' }, comptes), ['sacha']);
  assert.deepEqual(visiblePour({ beneficiaireId: 'noe' }, comptes), ['alix', 'sacha']);
});

test('un membre utilisé quelque part ne se supprime pas', () => {
  const vide = { evenements: [], cadeaux: [], reglements: [], roles: [] };
  const cadeau = { beneficiaireId: 'x', acheteurId: null, rembourseurs: [] };
  assert.equal(membreUtilise('m', vide), false);
  for (const usage of [
    { evenements: [{ participants: ['m'] }] },
    { cadeaux: [{ ...cadeau, beneficiaireId: 'm' }] },
    { cadeaux: [{ ...cadeau, acheteurId: 'm' }] },
    { cadeaux: [{ ...cadeau, rembourseurs: ['m'] }] },
    { reglements: [{ deId: 'm', aId: 'x' }] },
    { reglements: [{ deId: 'x', aId: 'm' }] },
    { roles: [{ membreId: 'm' }] },
  ]) assert.equal(membreUtilise('m', { ...vide, ...usage }), true, JSON.stringify(usage));
});

test('on ne retire ni un participant qui a des cadeaux, ni soi-même', () => {
  const cadeaux = [{ evenementId: 'noel', beneficiaireId: 'noe' }, { evenementId: 'autre', beneficiaireId: 'lina' }];
  const noel = { id: 'noel', participants: ['noe', 'lina', 'rosa', 'sacha'] };
  assert.deepEqual(retraitsImpossibles(noel, ['rosa', 'sacha'], cadeaux, 'sacha'), ['noe']);
  assert.deepEqual(retraitsImpossibles(noel, ['noe'], cadeaux, 'sacha'), ['sacha']);
  assert.deepEqual(retraitsImpossibles(noel, ['noe', 'sacha'], cadeaux, 'sacha'), []);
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
