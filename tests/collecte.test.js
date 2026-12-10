/**
 * Tests du récepteur de réponses (collecte/serveur.mjs), sur un port local libre.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'ouqac-collecte-'));
process.env.MAX_PER_MINUTE = '1000';
process.env.DASHBOARD_PASSWORD = 'mot-de-passe-essai';
const { createCollector, sanitize } = await import('../collecte/serveur.mjs');

const server = createCollector();
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => server.close());

const post = (body, path = '/api/reponse') => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const lines = () => readFileSync(join(process.env.DATA_DIR, 'reponses.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

const basic = (pw) => ({ Authorization: 'Basic ' + Buffer.from('equipe:' + pw).toString('base64') });

test('santé', async () => {
    assert.deepEqual(await (await fetch(base + '/api/sante')).json(), { ok: true });
});

test('une soumission valide est enregistrée avec la date de réception', async () => {
    const res = await post({ sessionId: 'ab12-cd34', task_T1_result: 'success', task_T1_time_s: 41, susScore: 77.5, q_plu: 'Clair', _subject: 'ignoré' });
    assert.equal(res.status, 200);
    const [row] = lines();
    assert.equal(row.sessionId, 'ab12-cd34');
    assert.equal(row.task_T1_time_s, 41);
    assert.ok(row.receivedAt);
    assert.equal('_subject' in row, false);
});

test('la même session renvoyée n\'est pas enregistrée deux fois', async () => {
    const res = await post({ sessionId: 'ab12-cd34', task_T1_result: 'timeout' });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).duplicate, true);
    assert.equal(lines().length, 1);
});

test('les soumissions invalides sont refusées', async () => {
    assert.equal((await post('pas du json')).status, 400);
    assert.equal((await post({ sans: 'identifiant' })).status, 422);
    assert.equal((await post({ sessionId: '<script>' })).status, 422);
    assert.equal((await post([1, 2])).status, 422);
    assert.equal((await fetch(base + '/api/reponse')).status, 405);
    assert.equal((await post({ sessionId: 'zz99-yy88' }, '/autre')).status, 404);
    assert.equal(lines().length, 1);
});

test('nettoyage : clés et valeurs bornées', () => {
    const clean = sanitize({ sessionId: 'abcd', 'clé invalide!': 1, long: 'x'.repeat(10000), objet: { a: 1 }, ok: true, vide: null });
    assert.equal(clean.long.length, 6000);
    assert.equal('objet' in clean, false);
    assert.equal('clé invalide!' in clean, false);
    assert.equal(clean.ok, true);
    assert.equal(clean.vide, '');
});

test('une requête trop volumineuse est coupée', async () => {
    await assert.rejects(post({ sessionId: 'big1-big2', blob: 'x'.repeat(300_000) }));
    assert.equal(lines().length, 1);
    assert.ok(existsSync(join(process.env.DATA_DIR, 'reponses.jsonl')));
});

test('la date de réception ne peut pas être imposée par le client', async () => {
    await post({ sessionId: 'date-spoof', receivedAt: '1999-01-01T00:00:00.000Z' });
    const row = lines().find((l) => l.sessionId === 'date-spoof');
    assert.notEqual(row.receivedAt, '1999-01-01T00:00:00.000Z');
});

test('présence : enregistrée en mémoire, comptée en cours, retirée une fois terminée', async () => {
    const ping = (id, task, pilote = false) => post({ sessionId: id, task, pilote }, '/api/presence');
    assert.equal((await ping('pres-0001', 'T9')).status, 204);
    assert.equal((await ping('pres-0002', 'T1')).status, 204);
    assert.equal((await ping('pres-pilote', 'T2', true)).status, 204);
    const get = async () => (await fetch(base + '/api/tableau/donnees', { headers: basic('mot-de-passe-essai') })).json();
    let d = await get();
    const termines0 = d.termines;
    assert.equal(d.enCours.total, 2);
    assert.equal(d.enCours.pilotes, 1);
    assert.deepEqual(d.enCours.parTache, { T9: 1, T1: 1 });
    assert.equal(d.demarres, 2);
    // pres-0001 envoie son questionnaire : il n'est plus « en cours »
    await post({ sessionId: 'pres-0001', task_T9_result: 'success', task_T9_time_s: 20, task_T9_seq: 6, sus1: 5, sus2: 1, sus3: 5, sus4: 1, sus5: 5, sus6: 1, sus7: 5, sus8: 1, sus9: 5, sus10: 1 });
    d = await get();
    assert.equal(d.enCours.total, 1);
    assert.equal(d.termines, termines0 + 1);
    assert.ok(d.sus.scores.includes(100));
    assert.equal(d.taches.find((t) => t.id === 'T9').category, 'recherche');
});

test('tableau de bord : protégé par mot de passe', async () => {
    assert.equal((await fetch(base + '/api/tableau')).status, 401);
    assert.equal((await fetch(base + '/api/tableau', { headers: basic('mauvais') })).status, 401);
    const ok = await fetch(base + '/api/tableau', { headers: basic('mot-de-passe-essai') });
    assert.equal(ok.status, 200);
    assert.match(await ok.text(), /Suivi du test/);
    assert.equal((await fetch(base + '/api/tableau/donnees')).status, 401);
});
