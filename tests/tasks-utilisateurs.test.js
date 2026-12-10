/**
 * Tests des tâches du test d'utilisabilité (tests-utilisateurs/js/tasks.js).
 * On ne lance pas le runner (il dépend du navigateur) : on vérifie que les
 * tâches sont bien formées, que les salles citées existent dans le graphe et
 * que chaque critère de réussite répond comme prévu sur des états simulés.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tasks, taskCountWord, taskMinutes, drawTasks, CATEGORIES } from '../tests-utilisateurs/js/tasks.js';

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
    // Scénario « déjà commencé » : la page s'ouvre sur l'écran du setup, avec le trajet chargé
    const named = (name) => node(name);
    for (const t of tasks) {
        const state = t.setup
            ? { ...initial, screen: t.setup.autoResume === false ? 'home' : t.setup.screen, stepIndex: t.setup.autoResume === false ? 0 : (t.setup.stepIndex ?? 0), startNode: named(t.setup.from), endNode: named(t.setup.to), activeRouteNodes: ['a'] }
            : initial;
        assert.equal(t.check(state), false, `${t.id} réussie sans rien faire`);
    }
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

test('les textes d\'accueil annoncent le nombre de tâches tirées', () => {
    // Un participant fait une tâche par catégorie : 5 x 75 s + 2 min de questionnaire
    assert.equal(taskCountWord(), 'cinq');
    assert.equal(taskMinutes(), 8);
});

test('le tirage donne une tâche par catégorie, sans doublon, quel que soit le hasard', () => {
    let seed = 1;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 200; i++) {
        const ids = drawTasks(random);
        assert.equal(ids.length, CATEGORIES.length);
        assert.deepEqual(ids.map((id) => byId(id).category).sort(), [...CATEGORIES].sort());
    }
    for (const cat of CATEGORIES) {
        assert.ok(tasks.filter((t) => t.category === cat).length >= 4, `${cat} : au moins 4 tâches`);
    }
    // Toutes les tâches de la base finissent par être tirées
    const seen = new Set();
    for (let i = 0; i < 2000; i++) drawTasks(random).forEach((id) => seen.add(id));
    assert.equal(seen.size, tasks.length);
});

test('T9 à T24 : critères sur états simulés', () => {
    assert.equal(byId('T9').check({ targetNode: node('P2-Ascenseur', 'ascenseur') }), true);
    assert.equal(byId('T9').check({ targetNode: node('P2-1') }), false);
    assert.equal(byId('T11').check({ targetNode: node('V1-1260') }), true);
    assert.equal(byId('T12').check({ currentBuilding: 'pss' }), true);
    assert.equal(byId('T13').check({ currentBuilding: 'pss', currentFloor: '1' }), true);
    assert.equal(byId('T13').check({ currentBuilding: 'pp', currentFloor: '1' }), false);
    assert.equal(byId('T14').check({ screen: 'place', targetNode: node('V2-1450') }), true);
    assert.equal(byId('T15').check({ currentBuilding: 'pss', currentFloor: '2' }), true);
    const pmr = { routePrefPmr: true, startNode: node('P3-1'), endNode: node('P4-2'), activeRouteNodes: ['a'] };
    assert.equal(byId('T19').check(pmr), true);
    assert.equal(byId('T19').check({ ...pmr, routePrefPmr: false }), false);
    assert.equal(byId('T20').check({ screen: 'preview', startNode: node('P2-2'), endNode: node('P3-3') }), true);
    assert.equal(byId('T21').check({ endNode: node('P4-4'), finalNode: node('P3-3') }), true);
    assert.equal(byId('T22').check({ startNode: node('P4-1'), endNode: node('P2-3'), activeRouteNodes: ['a'] }), true);
    assert.equal(byId('T23').check({ screen: 'home' }), true);
    assert.equal(byId('T24').check({ screen: 'guide', stepIndex: 2 }), true);
    assert.equal(byId('T24').check({ screen: 'guide', stepIndex: 0 }), false);
});
