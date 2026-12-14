import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePrix, formatEuros, partager, membreIdDepuisPrenom, prenomPris, validerCadeau, membreUtilise,
  retraitsImpossibles, problemeRoles, parentsDe, validerEvenement, partsDe, normaliserParts, changeDepuis, changeEvenement,
  erreurMembre, initiale, teinte, validerIdee, usagesMembre,
} from '../js/domain.js';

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

test('identifiant stable', () => {
  assert.equal(membreIdDepuisPrenom('Alix', []), 'alix');
  assert.equal(membreIdDepuisPrenom('  Éloïse Anne ', []), 'eloise-anne');
  assert.equal(membreIdDepuisPrenom('Noé', ['noe', 'noe-2']), 'noe-3');
  assert.equal(membreIdDepuisPrenom('!!!', []), 'membre');
  assert.equal(prenomPris(' NOE ', [{ id: 'x', prenom: 'Noé' }]), true);
  assert.equal(prenomPris('Noé', [{ id: 'x', prenom: 'Noé' }], 'x'), false);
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

const ev = { id: 'noel', nom: 'Noël', beneficiaires: ['leo', 'julie'], donateurs: ['nicolas', 'charlotte', 'mamie'] };
const parents = ['charlotte', 'nicolas'];
const ok = { libelle: 'Lego', prixCentimes: 4500, imageUrl: null, payeurId: 'commun',
  beneficiaires: ['leo'], donateurs: ['mamie', 'nicolas'], parts: null };

test('les parents sont les membres reliés aux comptes', () => {
  assert.deepEqual(parentsDe([{ role: 'admin', membreId: 'nicolas' }, { role: 'admin', membreId: 'charlotte' }, { role: 'x', membreId: 'z' }]), parents);
});

test('cadeau : libellé seul suffit, puis chaque refus', () => {
  assert.deepEqual(validerCadeau(ok, ev, parents), []);
  assert.deepEqual(validerCadeau({ ...ok, prixCentimes: null, payeurId: null, donateurs: [] }, ev, parents), []);
  assert.deepEqual(validerCadeau({ ...ok, payeurId: 'charlotte' }, { ...ev, donateurs: ['mamie', 'nicolas'] }, parents), []);
  for (const [modif, motif] of [
    [{ libelle: ' ' }, /libellé/i], [{ prixCentimes: null }, /prix/i], [{ beneficiaires: ['zoe'] }, /bénéficiaire/i],
    [{ donateurs: ['zoe'] }, /donateur/i], [{ payeurId: 'zoe' }, /payé/i],
    [{ parts: { mamie: 1000, nicolas: 1000 } }, /somme/i], [{ parts: { mamie: 4500 } }, /somme|parts/i],
    [{ imageUrl: 'http://x.fr/a.png' }, /https/], [{ beneficiaires: [] }, /bénéficiaire/i], [{ donateurs: ['leo'] }, /soi-même|donateur/i], [{ imageUrl: `https://x.fr/${'a'.repeat(3000)}` }, /trop long/],
  ]) assert.match(validerCadeau({ ...ok, ...modif }, ev, parents).join(' '), motif, JSON.stringify(modif).slice(0, 60));
});

test('parts : égales par défaut, personnalisées si cohérentes, sinon égales', () => {
  assert.deepEqual(partsDe(ok), { mamie: 2250, nicolas: 2250 });
  assert.deepEqual(partsDe({ ...ok, parts: { mamie: 3500, nicolas: 1000 } }), { mamie: 3500, nicolas: 1000 });
  assert.deepEqual(partsDe({ ...ok, parts: { mamie: 4500 } }), { mamie: 2250, nicolas: 2250 });
  assert.deepEqual(partsDe({ ...ok, parts: { mamie: 100, nicolas: 100 } }), { mamie: 2250, nicolas: 2250 });
  assert.equal(partsDe({ ...ok, prixCentimes: null }), null);
  assert.equal(partsDe({ ...ok, donateurs: [] }), null);
  assert.equal(normaliserParts({ mamie: 2250, nicolas: 2250 }, 4500, ['nicolas', 'mamie']), null);
  assert.deepEqual(normaliserParts({ mamie: 3500, nicolas: 1000 }, 4500, ['nicolas', 'mamie']), { mamie: 3500, nicolas: 1000 });
});

test('événement : un nom, des bénéficiaires et des donateurs, sans catégorie', () => {
  const membres = [{ id: 'leo' }, { id: 'mamie' }];
  const bon = { nom: 'Noël', beneficiaires: ['leo', 'mamie'], donateurs: ['mamie'] };
  assert.deepEqual(validerEvenement(bon, membres), []);
  assert.match(validerEvenement({ ...bon, nom: ' ' }, membres).join(' '), /nom/i);
  assert.match(validerEvenement({ ...bon, beneficiaires: [] }, membres).join(' '), /reçoit/i);
  assert.match(validerEvenement({ ...bon, donateurs: [] }, membres).join(' '), /offre/i);
  assert.match(validerEvenement({ ...bon, donateurs: ['zoe'] }, membres).join(' '), /n’existe plus/i);
});

test('on ne s’offre pas à soi-même, et les images acceptées', () => {
  const soi = { ...ok, donateurs: ['leo'] };
  assert.match(validerCadeau(soi, { ...ev, donateurs: ['leo'] }, parents).join(' '), /soi-même/);
  assert.deepEqual(validerCadeau({ ...ok, imageUrl: 'data:image/jpeg;base64,AAAA' }, ev, parents), []);
  assert.match(validerCadeau({ ...ok, imageUrl: `data:image/jpeg;base64,${'A'.repeat(300001)}` }, ev, parents).join(' '), /lourde/);
});

test('idée : un membre, un libellé, une image valable', () => {
  const membres = [{ id: 'leo' }];
  const idee = { membreId: 'leo', libelle: 'Lego', prixCentimes: null, imageUrl: null };
  assert.deepEqual(validerIdee(idee, membres), []);
  assert.match(validerIdee({ ...idee, membreId: 'zoe' }, membres).join(' '), /pour qui/i);
  assert.match(validerIdee({ ...idee, membreId: null }, membres).join(' '), /pour qui/i);
  assert.match(validerIdee({ ...idee, libelle: ' ' }, membres).join(' '), /libellé/i);
  assert.match(validerIdee({ ...idee, imageUrl: 'http://x.fr/a.png' }, membres).join(' '), /https/);
  assert.equal(membreUtilise('leo', { idees: [{ membreId: 'leo' }], evenements: [], cadeaux: [], reglements: [], roles: [] }), true);
});

test('retraits et suppressions bloqués quand le membre est utilisé', () => {
  const cadeaux = [{ ...ok, evenementId: 'noel', payeurId: 'charlotte' }, { ...ok, evenementId: 'autre', beneficiaires: ['julie'] }];
  const regl = [{ evenementId: 'noel', deId: 'julie', aId: 'commun' }];
  const sans = (nouveau) => retraitsImpossibles(ev, nouveau, cadeaux, [], parents);
  assert.deepEqual(sans({ beneficiaires: ['julie'], donateurs: ['charlotte'] }), ['leo', 'mamie', 'nicolas']);
  assert.deepEqual(sans({ beneficiaires: ['leo'], donateurs: ['mamie', 'nicolas'] }), []);
  assert.deepEqual(retraitsImpossibles(ev, { beneficiaires: ['leo'], donateurs: ev.donateurs }, [], regl, parents), ['julie']);
  const lui = { ...ok, evenementId: 'noel', beneficiaires: ['mamie'], donateurs: ['nicolas'], payeurId: null };
  const deux = { ...ev, beneficiaires: ['mamie'], donateurs: ['mamie', 'nicolas'] };
  assert.deepEqual(retraitsImpossibles(deux, { beneficiaires: ['mamie'], donateurs: ['nicolas'] }, [lui], [], parents), []);
  const vide = { evenements: [], cadeaux: [], reglements: [], roles: [] };
  assert.equal(membreUtilise('m', vide), false);
  const c = { beneficiaires: [], donateurs: [], payeurId: null };
  for (const usage of [{ evenements: [{ beneficiaires: ['m'], donateurs: [] }] }, { evenements: [{ beneficiaires: [], donateurs: ['m'] }] },
    { cadeaux: [{ ...c, beneficiaires: ['m'] }] }, { cadeaux: [{ ...c, donateurs: ['m'] }] }, { cadeaux: [{ ...c, payeurId: 'm' }] },
    { reglements: [{ deId: 'm' }] }, { reglements: [{ aId: 'm' }] }, { roles: [{ membreId: 'm' }] }]) {
    assert.equal(membreUtilise('m', { ...vide, ...usage }), true, JSON.stringify(usage));
  }
});

test('l’identifiant « commun » est réservé', () => {
  assert.equal(membreIdDepuisPrenom('Commun', []), 'commun-2');
});

test('fiche ouverte : repère un cadeau supprimé ou modifié ailleurs', () => {
  const ouvert = { id: 'a', ...ok, evenementId: 'noel' };
  assert.equal(changeDepuis(ouvert, { ...ouvert }), null);
  assert.equal(changeDepuis(ouvert, undefined), 'supprime');
  assert.equal(changeDepuis(ouvert, { ...ouvert, donateurs: ['mamie'] }), 'modifie');
  assert.equal(changeDepuis(ouvert, { ...ouvert, parts: { mamie: 4000, nicolas: 500 } }), 'modifie');
  const parts = { ...ouvert, parts: { mamie: 4000, nicolas: 500 } };
  assert.equal(changeDepuis(parts, { ...parts, parts: { nicolas: 500, mamie: 4000 } }), null);
});

test('membre : prénom obligatoire, unique, et toujours présent si on le modifie', () => {
  const membres = [{ id: 'noe', prenom: 'Noé' }];
  const err = (o) => erreurMembre({ prenom: 'Zoé', id: 'zoe', existant: false, ...o }, membres);
  assert.equal(err({}), null);
  assert.match(err({ prenom: '' }), /prénom/i);
  assert.match(err({ prenom: 'NOE' }), /existe déjà/);
  assert.equal(err({ prenom: 'Noé', id: 'noe', existant: true }), null);
  assert.equal(err({ prenom: 'Noé', id: 'noe' }), null); // nouvel essai après une écriture restée en attente
  assert.match(err({ id: 'parti', existant: true }), /supprimé/);
});

test('rond sans photo : initiale et couleur stable', () => {
  assert.equal(initiale(' éloïse'), 'É');
  assert.equal(initiale(''), '?');
  assert.equal(teinte('leo'), teinte('leo'));
  assert.ok([0, 1, 2, 3].includes(teinte('mamie')));
});

test('événement modifié ou supprimé depuis l’ouverture de sa fenêtre', () => {
  const ouvert = { id: 'n', nom: 'Noël', date: null, beneficiaires: ['leo', 'julie'], donateurs: ['sacha'] };
  assert.equal(changeEvenement(ouvert, { ...ouvert, beneficiaires: ['julie', 'leo'] }), null);
  assert.equal(changeEvenement(ouvert, { ...ouvert, donateurs: ['sacha', 'papi'] }), 'modifie');
  assert.equal(changeEvenement(ouvert, { ...ouvert, date: '2026-12-25' }), 'modifie');
  assert.equal(changeEvenement(ouvert, undefined), 'supprime');
});

test('acheteur d’une idée : un membre ou le compte commun, avec un prix', () => {
  const membres = [{ id: 'leo' }, { id: 'mamie' }];
  const idee = { membreId: 'leo', libelle: 'Lego', prixCentimes: 4500, imageUrl: null, payeurId: 'mamie' };
  assert.deepEqual(validerIdee(idee, membres), []);
  assert.deepEqual(validerIdee({ ...idee, payeurId: 'commun' }, membres), []);
  assert.match(validerIdee({ ...idee, payeurId: 'parti' }, membres).join(' '), /acheteur/i);
  assert.match(validerIdee({ ...idee, prixCentimes: null }, membres).join(' '), /prix/i);
  const usage = { idees: [idee], evenements: [], cadeaux: [], reglements: [], roles: [] };
  assert.equal(membreUtilise('mamie', usage), true);
});

test('un acheteur venu d’une idée peut payer sans être donateur', () => {
  const evenement = { beneficiaires: ['leo'], donateurs: ['nicolas'] };
  const cadeau = { libelle: 'Lego', prixCentimes: 4500, imageUrl: null, payeurId: 'mamie', beneficiaires: ['leo'], donateurs: [], parts: null };
  assert.match(validerCadeau(cadeau, evenement, ['nicolas']).join(' '), /Payé par/);
  assert.deepEqual(validerCadeau(cadeau, evenement, ['nicolas'], ['mamie']), []);
});

test('sans destinataire, l’acheteur est obligatoire (liste « à offrir »)', () => {
  const membres = [{ id: 'mamie' }];
  const idee = { membreId: null, libelle: 'Atlas', prixCentimes: 1200, imageUrl: null, payeurId: 'mamie' };
  assert.deepEqual(validerIdee(idee, membres), []);
  assert.match(validerIdee({ ...idee, payeurId: null }, membres).join(' '), /acheteur/i);
  assert.match(validerIdee({ ...idee, prixCentimes: null }, membres).join(' '), /prix/i);
});

test('suppression d’un membre : dit où il est encore utilisé', () => {
  const vide = { idees: [], evenements: [], cadeaux: [], reglements: [], roles: [] };
  assert.deepEqual(usagesMembre('tatie', vide), []);
  assert.deepEqual(usagesMembre('tatie', { ...vide,
    roles: [{ membreId: 'tatie' }],
    evenements: [{ id: 'n', nom: 'Noël', donateurs: ['tatie'], beneficiaires: [] }],
    idees: [{ libelle: 'Atlas', membreId: null, payeurId: 'tatie' }],
    cadeaux: [{ libelle: 'Puzzle', beneficiaires: ['tatie'], donateurs: [], payeurId: null }],
    reglements: [{ evenementId: 'n', deId: 'tatie', aId: 'commun' }],
  }), ['un compte de connexion', 'l’événement « Noël »', 'le cadeau « Puzzle »', 'l’idée « Atlas »', 'un remboursement']);
  const cinq = ['A', 'B', 'C', 'D', 'E'].map((libelle) => ({ libelle, membreId: 'tatie' }));
  assert.deepEqual(usagesMembre('tatie', { ...vide, idees: cinq }),
    ['l’idée « A »', 'l’idée « B »', 'l’idée « C »', '2 autres idées']);
});
