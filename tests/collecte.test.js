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
const { createCollector, sanitize } = await import('../collecte/serveur.mjs');

const server = createCollector();
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => server.close());

const post = (body, path = '/api/reponse') => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const lines = () => readFileSync(join(process.env.DATA_DIR, 'reponses.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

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
