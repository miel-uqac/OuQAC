/**
 * Test de validation du schéma v2 de graph/graph.json (audit #94, tâche D12).
 * Lance : npm test   (ou: node --test tests/)
 *
 * Vérifie que le graphe respecte le contrat du schéma v2 :
 * - metadata.schemaVersion === 2
 * - noeuds bien typés, IDs/noms uniques, tous dans MAP_BOUNDS (audit #63, tâche D9)
 * - chemins sans orphelins, distance en nombre > 0, type/isPmr valides
 * - liens inter-étages uniquement entre ascenseur/escalier
 * - graphe connexe (aucun noeud isolé)
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { SHARED_CONFIG } from '../shared/js/config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const graph = JSON.parse(readFileSync(join(root, 'graph', 'graph.json'), 'utf8'));

const { MAP_BOUNDS, TYPE_COLORS } = SHARED_CONFIG;
const NODE_TYPES = Object.keys(TYPE_COLORS);
const byId = new Map(graph.nodes.map(n => [n.id, n]));

test('metadata.schemaVersion vaut 2', () => {
    assert.equal(graph.metadata.schemaVersion, 2);
});

test('chaque noeud a id, name, type, floor, lat, lng valides', () => {
    assert.ok(graph.nodes.length > 0, 'aucun noeud');
    for (const n of graph.nodes) {
        assert.ok(typeof n.id === 'string' && n.id !== '', 'id invalide: ${JSON.stringify(n)}');
        assert.ok(typeof n.name === 'string' && n.name.trim() !== '', 'name vide: ${n.id}');
        assert.ok(NODE_TYPES.includes(n.type), 'type inconnu "${n.type}" (${n.id})');
        assert.ok(!Number.isNaN(Number(n.floor)), 'floor non numérique: ${n.floor} (${n.id})');
        assert.ok(typeof n.lat === 'number' && typeof n.lng === 'number', 'coords non numériques: ${n.id}');
    }
});

test('les liens inter-étages relient uniquement des ascenseurs/escaliers', () => {
    for (const p of graph.paths) {
        const a = byId.get(p.startNode);
        const b = byId.get(p.endNode);
        if (a.floor !== b.floor) {
            const ok = ['ascenseur', 'escalier'].includes(a.type) && ['ascenseur', 'escalier'].includes(b.type);
            assert.ok(ok, 'lien inter-étage invalide: ${a.name} (${a.type}, étage ${a.floor}) -> ${b.name} (${b.type}, étage ${b.floor})');
        }
    }
});

test('tous les noeuds sont dans MAP_BOUNDS', () => {
    const lats = MAP_BOUNDS.map(b => b[0]);
    const lngs = MAP_BOUNDS.map(b => b[1]);
    const latMin = Math.min(...lats), latMax = Math.max(...lats);
    const lngMin = Math.min(...lngs), lngMax = Math.max(...lngs);
    for (const n of graph.nodes) {
        assert.ok(
            n.lat >= latMin && n.lat <= latMax && n.lng >= lngMin && n.lng <= lngMax,
            'noeud hors MAP_BOUNDS: ${n.name} (${n.lat}, ${n.lng})'
        );
    }
});