/**
 * ====================================================================
 * APPLICATION : OùQAC - Tests
 * FICHIER : chargement.test.js
 * RÔLE : Tests de fumée de l'interface de chargement (spinner, erreur, toasts)
 * ====================================================================
 * * DESCRIPTION :
 * Vérifie sans navigateur que le balisage de communaute/index.html contient
 * les éléments attendus par ui.js, puis exerce showLoadingIndicator,
 * showDataError, showToast et la déduplication avec un DOM factice minimal.
 * * LANCEMENT (depuis la racine du dépôt) :
 *   node --test tests/chargement.test.js
 **/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// ---------------------------------------------------------------------------
// Balisage : les identifiants utilisés par ui.js doivent exister
// ---------------------------------------------------------------------------
const html = readFileSync(new URL('../communaute/index.html', import.meta.url), 'utf8');

test('le panneau communauté contient les éléments de chargement et de toast', () => {
    for (const id of ['loading-overlay', 'data-error', 'data-error-text', 'btn-retry-load', 'toast-container']) {
        assert.ok(html.includes(`id="${id}"`), `#${id} doit être présent dans communaute/index.html`);
    }
    assert.ok(html.includes('class="loading-spinner"'), 'le spinner doit être présent');
    assert.ok(html.includes('Réessayer'), 'le bouton de nouvelle tentative doit être libellé en français');
});

// ---------------------------------------------------------------------------
// DOM factice minimal, suffisant pour ui.js
// ---------------------------------------------------------------------------
class FakeClassList {
    constructor() { this.set = new Set(); }
    add(c) { this.set.add(c); }
    remove(c) { this.set.delete(c); }
    contains(c) { return this.set.has(c); }
}
class FakeElement {
    constructor(id = '') {
        this.id = id;
        this.children = [];
        this.dataset = {};
        this.textContent = '';
        this.className = '';
        this.classList = new FakeClassList();
        this._listeners = new Map();
    }
    appendChild(child) { this.children.push(child); return child; }
    remove() {
        this.removed = true;
    }
    addEventListener(type, handler) {
        if (!this._listeners.has(type)) this._listeners.set(type, []);
        this._listeners.get(type).push(handler);
    }
    removeEventListener(type, handler) {
        const list = this._listeners.get(type) || [];
        this._listeners.set(type, list.filter(h => h !== handler));
    }
    dispatch(type) {
        for (const handler of this._listeners.get(type) || []) handler();
    }
}

const elements = new Map();
function el(id) {
    if (!elements.has(id)) elements.set(id, new FakeElement(id));
    return elements.get(id);
}

globalThis.document = {
    // Les éléments connus sont créés à la demande, comme le ferait le document
    getElementById: id => el(id),
    createElement: () => new FakeElement()
};
globalThis.requestAnimationFrame = cb => cb();

const UI = await import('../communaute/js/views/ui.js');

// ---------------------------------------------------------------------------
// Spinner et bannière d'erreur
// ---------------------------------------------------------------------------
test('showLoadingIndicator / hideLoadingIndicator pilotent la classe hidden', () => {
    el('loading-overlay').classList.add('hidden');
    UI.showLoadingIndicator();
    assert.equal(el('loading-overlay').classList.contains('hidden'), false);
    UI.hideLoadingIndicator();
    assert.equal(el('loading-overlay').classList.contains('hidden'), true);
});

test('showDataError affiche le message et branche une seule fois Réessayer', () => {
    let attempts = 0;
    UI.showDataError('Impossible de charger', () => attempts++);
    assert.equal(el('data-error-text').textContent, 'Impossible de charger');
    assert.equal(el('data-error').classList.contains('hidden'), false);

    // Réaffichage : l'ancien écouteur doit être retiré, pas empilé
    UI.showDataError('Impossible de charger', () => attempts++);
    assert.equal((el('btn-retry-load')._listeners.get('click') || []).length, 1);

    el('btn-retry-load').dispatch('click');
    assert.equal(attempts, 1);
});

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
test('showToast crée un toast visible', () => {
    const container = el('toast-container');
    const toast = UI.showToast('Bonjour', 'info');
    assert.equal(container.children.length, 1);
    assert.equal(toast.textContent, 'Bonjour');
    assert.equal(toast.dataset.message, 'Bonjour');
    assert.ok(toast.className.includes('toast-info'));
    assert.equal(toast.classList.contains('visible'), true);
});

test('showToast déduplique les messages identiques', () => {
    const container = el('toast-container');
    const count = container.children.length;
    const again = UI.showToast('Bonjour', 'info');
    assert.equal(container.children.length, count, 'aucun second toast identique ne doit être ajouté');
    assert.equal(again.dataset.message, 'Bonjour');

    UI.showToast('Autre message', 'error');
    assert.equal(container.children.length, count + 1, 'un message différent crée bien un toast');
});
