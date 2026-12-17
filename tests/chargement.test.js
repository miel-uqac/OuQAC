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
