/**
 * ====================================================================
 * APPLICATION : OuQAC - Tests
 * FICHIER : stepGrouper.test.js
 * RÔLE : Vérifie le regroupement des étapes textuelles en consignes
 * ====================================================================
 **/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupSteps, iconForStep } from '../communaute/js/stepGrouper.js';

// Fabrique une étape "brute" similaire à ce que renvoie routeController
function step(text, floor = '1', pathIndex = 0) {
    return {
        text,
        pathIndex,
        angle: 0,
        node: { userData: { floor, name: `node-${text}` } }
    };
}

test('les segments "avancer" successifs forment une seule consigne de marche', () => {
    const grouped = groupSteps([
        step('Départ de P2-1'),
        step('Avancer jusqu\'à P2-C1'),
        step('Avancer jusqu\'à P2-C2'),
        step('Avancer jusqu\'à P2-Ascenseur'),
        step('Arrivée à P2-Ascenseur')
    ]);
    const walks = grouped.filter(s => s.kind === 'walk');
    assert.equal(walks.length, 1);
    assert.ok(/P2-Ascenseur/.test(walks[0].detail));
});

test('deux consignes "ascenseur" consécutives se fusionnent en une seule', () => {
    const grouped = groupSteps([
        step('Départ de P2-Ascenseur', '2'),
        step("Prendre l'ascenseur jusqu'au niveau 3", '2'),
        step("Prendre l'ascenseur jusqu'au niveau 4", '3'),
        step('Arrivée à P4-4', '4')
    ]);
    const elevators = grouped.filter(s => s.kind === 'elevator');
    assert.equal(elevators.length, 1);
    assert.equal(elevators[0].toFloor, '4');
});

test('un virage ouvre une nouvelle consigne distincte de la marche', () => {
    const grouped = groupSteps([
        step('Départ de P2-1'),
        step('Avancer jusqu\'à P2-C1'),
        step('Tourner à gauche près de P2-C1'),
        step('Avancer jusqu\'à P2-C2'),
        step('Arrivée à P2-2')
    ]);
    assert.equal(grouped[0].kind, 'start');
    assert.equal(grouped[1].kind, 'walk');
    assert.equal(grouped[2].kind, 'turn');
    assert.ok(/gauche/i.test(grouped[2].title));
});

test('iconForStep renvoie une classe FontAwesome par type', () => {
    assert.equal(iconForStep({ kind: 'elevator' }), 'fa-elevator');
    assert.equal(iconForStep({ kind: 'stairs' }), 'fa-stairs');
    assert.equal(iconForStep({ kind: 'arrive' }), 'fa-flag-checkered');
    assert.ok(iconForStep({ kind: 'turn', title: 'Tourner à droite' }).includes('arrow'));
});
