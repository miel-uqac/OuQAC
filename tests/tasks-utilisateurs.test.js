/**
 * Tests des tâches du test d'utilisabilité (tests-utilisateurs/js/tasks.js).
 * On ne lance pas le runner (il dépend du navigateur) : on vérifie que les
 * tâches sont bien formées, que les salles citées existent dans le graphe et
 * que chaque critère de réussite répond comme prévu sur des états simulés.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tasks, taskCountWord, taskMinutes } from '../tests-utilisateurs/js/tasks.js';

const graph = JSON.parse(readFileSync(new URL('../graph/graph.json', import.meta.url), 'utf8'));
const roomNames = new Set(graph.nodes.map((n) => n.name));

// Un nœud tel que le PWA le stocke dans state : un marqueur dont les données sont dans userData
const node = (name, type = 'salle') => ({ userData: { name, type } });
const byId = (id) => tasks.find((t) => t.id === id);

test('chaque tâche est complète et les identifiants sont uniques', () => {
    const ids = tasks.map((t) => t.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const t of tasks) {
        assert.match(t.id, /^T\d+$/);
        assert.ok(t.title && t.scenario, `${t.id} : titre et scénario`);
        assert.equal(typeof t.check, 'function', `${t.id} : check`);
        assert.ok(t.timeoutMs >= 30_000, `${t.id} : limite de temps`);
    }
});

test('les salles citées par les scénarios existent dans le graphe', () => {
    for (const t of tasks) {
        const cited = t.scenario.match(/\b[PV]\d-\d+\b/g) || [];
        for (const name of cited) assert.ok(roomNames.has(name), `${t.id} cite ${name}, absente du graphe`);
        if (t.setup) {
            assert.ok(roomNames.has(t.setup.from), `${t.id} : départ ${t.setup.from}`);
            assert.ok(roomNames.has(t.setup.to), `${t.id} : arrivée ${t.setup.to}`);
            assert.ok(['preview', 'guide'].includes(t.setup.screen), `${t.id} : écran ${t.setup.screen}`);
        }
    }
});

test('aucun critère n\'est déjà rempli sur l\'état de première connexion', () => {
    const initial = {
        currentFloor: '0', screen: 'home', startNode: null, endNode: null, targetNode: null,
        activeRouteNodes: [], routePrefPmr: false, routePrefEnvironment: 'indoor',
    };
    for (const t of tasks) assert.equal(t.check(initial), false, `${t.id} réussie sans rien faire`);
});

test('T1 : itinéraire P2-1 vers P3-3', () => {
    const ok = { startNode: node('P2-1'), endNode: node('P3-3'), activeRouteNodes: ['a', 'b'] };
    assert.equal(byId('T1').check(ok), true);
    assert.equal(byId('T1').check({ ...ok, endNode: node('P4-4') }), false);
    assert.equal(byId('T1').check({ ...ok, activeRouteNodes: [] }), false);
});

test('T2 : sans escalier obligatoire', () => {
    const ok = { routePrefPmr: true, startNode: node('P2-2'), endNode: node('P4-4'), activeRouteNodes: ['a'] };
    assert.equal(byId('T2').check(ok), true);
    assert.equal(byId('T2').check({ ...ok, routePrefPmr: false }), false);
});

test('T3 : localiser sans itinéraire', () => {
    assert.equal(byId('T3').check({ targetNode: node('V2-1450'), activeRouteNodes: [] }), true);
    assert.equal(byId('T3').check({ targetNode: node('V2-1450'), activeRouteNodes: ['a'] }), false);
});

test('T4 : niveau 4 affiché (le niveau est une chaîne dans le PWA)', () => {
    assert.equal(byId('T4').check({ currentFloor: '4' }), true);
    assert.equal(byId('T4').check({ currentFloor: 4 }), true);
    assert.equal(byId('T4').check({ currentFloor: '3' }), false);
});

test('T5 : chemin extérieur choisi', () => {
    const ok = { routePrefEnvironment: 'outdoor', startNode: node('P2-1'), endNode: node('V2-1450'), activeRouteNodes: ['a'] };
    assert.equal(byId('T5').check(ok), true);
    assert.equal(byId('T5').check({ ...ok, routePrefEnvironment: 'any' }), false);
});

test('T6 : une fiche de toilettes est ouverte', () => {
    assert.equal(byId('T6').check({ targetNode: node('toilettes_1_3_e0', 'wc') }), true);
    assert.equal(byId('T6').check({ targetNode: node('P2-1') }), false);
});

test('T7 : guidage terminé sur le bon trajet', () => {
    const ok = { screen: 'arrived', startNode: node('P2-1'), endNode: node('P3-3') };
    assert.equal(byId('T7').check(ok), true);
    assert.equal(byId('T7').check({ ...ok, screen: 'guide' }), false);
    assert.equal(byId('T7').check({ ...ok, endNode: node('P4-4') }), false);
});

test('T8 : écran « Je me suis perdu » ouvert', () => {
    assert.equal(byId('T8').check({ screen: 'lost' }), true);
    assert.equal(byId('T8').check({ screen: 'guide' }), false);
});

test('les textes d\'accueil suivent le nombre de tâches', () => {
    assert.equal(taskCountWord(), 'huit');
    assert.equal(taskMinutes(), 12); // 8 x 75 s + 2 min de questionnaire
});
