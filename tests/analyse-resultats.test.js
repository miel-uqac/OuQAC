/**
 * Tests de l'analyse de les réponses reçues (scripts/lib/analyse-resultats.mjs).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, parseExport, cleanSubmissions, median, perTask, susFromAnswers, susOf, buildReport } from '../scripts/lib/analyse-resultats.mjs';

const csv = [
    'sessionId,pilote,task_T1_result,task_T1_time_s,task_T1_clicks,task_T1_seq,task_T9_result,sus1,sus2,sus3,sus4,sus5,sus6,sus7,sus8,sus9,sus10,q_plu,ctx_device',
    'a1,non,success,40,10,6,,5,1,5,1,5,1,5,1,5,1,"Clair, ""simple""\nrapide",Téléphone',
    'a2,non,timeout,90,30,2,success,3,3,3,3,3,3,3,3,3,3,,Ordinateur',
    'a3,oui,success,10,5,7,,5,1,5,1,5,1,5,1,5,1,,Téléphone',
    'a2,non,success,60,12,5,,3,3,3,3,3,3,3,3,3,3,,Ordinateur',
].join('\r\n');

test('lecture CSV : guillemets, virgules et retours à la ligne dans un champ', () => {
    const rows = parseCsv(csv);
    assert.equal(rows.length, 4);
    assert.equal(rows[0].q_plu, 'Clair, "simple"\nrapide');
    assert.equal(rows[1].task_T9_result, 'success');
});

test('lecture JSONL : un objet par ligne', () => {
    const rows = parseExport('{"sessionId":"a"}\n{"sessionId":"b"}\n\n', 'reponses.jsonl');
    assert.deepEqual(rows.map((r) => r.sessionId), ['a', 'b']);
});

test('lecture JSON : tableau ou { submissions }', () => {
    assert.equal(parseExport('[{"sessionId":"x"}]', 'a.json').length, 1);
    assert.equal(parseExport('{"submissions":[{"sessionId":"x"},{"sessionId":"y"}]}', 'a.json').length, 2);
});

test('les pilotes et les doublons sont écartés (dernier envoi gardé)', () => {
    const { kept, pilotes, doublons } = cleanSubmissions(parseCsv(csv));
    assert.equal(kept.length, 2);
    assert.equal(pilotes, 1);
    assert.equal(doublons, 1);
    assert.equal(kept.find((r) => r.sessionId === 'a2').task_T1_result, 'success');
});

test('médiane et statistiques par tâche', () => {
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([1, 2, 3, 4]), 2.5);
    assert.equal(median([]), null);
    const { kept } = cleanSubmissions(parseCsv(csv));
    const t1 = perTask(kept, 'T1');
    assert.equal(t1.n, 2);
    assert.equal(t1.success, 2);
    assert.equal(t1.medianTimeS, 50);
    assert.equal(t1.medianSeq, 5.5);
    assert.equal(perTask(kept, 'T9').n, 0);
});

test('SUS : extrêmes et recalcul depuis les 10 réponses', () => {
    assert.equal(susFromAnswers([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);
    assert.equal(susFromAnswers([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0);
    assert.equal(susFromAnswers([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), 50);
    assert.equal(susFromAnswers([3, null, 3, 3, 3, 3, 3, 3, 3, 3]), null);
    assert.equal(susOf({ susScore: '72.5' }), 72.5);
});

test('le rapport contient les sections et aucun pourcentage de réussite', () => {
    const md = buildReport(parseCsv(csv), { categoryOf: (id) => (id === 'T1' ? 'itineraire' : 'recherche') });
    for (const h of ['## Vue d\'ensemble', '## Par tâche', '## Par catégorie', '## Questionnaire SUS', '## Réponses ouvertes']) assert.ok(md.includes(h), h);
    assert.match(md, /\| T1 \| itineraire \| 2 sur 2 \|/);
    assert.match(md, /Moins de 5 participants/);
    assert.doesNotMatch(md, /%\s*de réussite/);
});
