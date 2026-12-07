/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : runner.js
 * RÔLE : Orchestration du parcours (tâches, chrono, SEQ, redirection)
 * ====================================================================
 *
 * Chargé uniquement si l'URL contient `?testSession=…`. Importe
 * l'objet `state` de l'application pour observer les crochets listés
 * dans `tasks.js`, sans modifier le code métier.
 *
 * Boucle principale :
 *   1. Attendre que le graphe soit chargé (state.nodes non vide)
 *   2. Pour chaque tâche (dans un ordre tiré au sort) :
 *        - Afficher scénario + chronomètre dans un bandeau fixe
 *        - Vérifier le prédicat `task.check(state)` toutes les 500 ms
 *        - Au succès / timeout / abandon : afficher un flash, poser SEQ
 *   3. Rediriger vers fin.html pour télécharger le JSON et ouvrir le SUS
 *
 * Le runner survit à un rafraîchissement : la session est persistée
 * dans localStorage à chaque étape.
 */

import { tasks as ALL_TASKS } from './tasks.js';
import { Chrono } from './chrono.js';
import { askSeq } from './seq.js';
import { load, save } from './collecteur.js';

const POLL_MS = 500;
const WAIT_GRAPH_TIMEOUT_MS = 15_000;

export async function startRunner() {
    const session = load();
    if (!session) {
        console.warn('[tests-utilisateurs] aucune session trouvée en localStorage. Repasser par tests-utilisateurs/ pour en créer une.');
        return;
    }

    // Import tardif : on ne touche au code métier que si on est en mode test
    const stateModule = await import('../../communaute/js/state.js');
    const { state } = stateModule;
    const mapModule = await import('../../communaute/js/map.js');

    try {
        await waitFor(() => Array.isArray(state.nodes) && state.nodes.length > 0, WAIT_GRAPH_TIMEOUT_MS);
    } catch {
        console.error('[tests-utilisateurs] graphe non chargé après 15 s, abandon du test.');
        return;
    }

    if (!Array.isArray(session.tasksOrder) || session.tasksOrder.length === 0) {
        session.tasksOrder = shuffle(ALL_TASKS.map((t) => t.id));
        save(session);
    }

    const banner = createBanner();
    document.body.appendChild(banner);

    for (let i = 0; i < session.tasksOrder.length; i++) {
        const id = session.tasksOrder[i];

        // Reprise après rafraîchissement : on saute ce qui est déjà fait
        if (session.tasks.find((t) => t.id === id)) continue;

        const task = ALL_TASKS.find((t) => t.id === id);
        if (!task) continue;

        // Entre deux tâches : vider l'écran (plus d'itinéraire visible)
        // et annoncer la nouvelle tâche dans une modale bloquante, pour
        // qu'on ne confonde pas avec la tâche qu'on vient de finir.
        // Le bandeau est mis à jour AVANT la modale pour que la nouvelle
        // consigne apparaisse déjà en arrière-plan.
        resetAppUi(state, mapModule);
        updateBanner(banner, task, i + 1, session.tasksOrder.length);
        if (i > 0) {
            await showNextTaskModal(task, i + 1, session.tasksOrder.length);
        }

        const result = await runTask(task, state, banner);
        session.tasks.push({ id: task.id, ...result });
        save(session);
    }

    session.finishedAt = new Date().toISOString();
    save(session);

    banner.remove();
    location.href = '../tests-utilisateurs/fin.html';
}

// ============================================================
// Déroulement d'une tâche
// ============================================================

async function runTask(task, state, banner) {
    const chrono = new Chrono();
    chrono.start();

    const elapsedEl = banner.querySelector('.tu-elapsed');
    const abandonBtn = banner.querySelector('.tu-abandon');

    const updateElapsed = () => { elapsedEl.textContent = formatTime(chrono.elapsedMs()); };
    const ticker = setInterval(updateElapsed, 200);
    updateElapsed();

    const outcome = await new Promise((resolve) => {
        const checker = setInterval(() => {
            try {
                if (task.check(state)) {
                    cleanup('success');
                    return;
                }
            } catch (err) {
                console.error('[tests-utilisateurs] erreur dans task.check', err);
            }
            if (chrono.elapsedMs() >= task.timeoutMs) {
                cleanup('timeout');
            }
        }, POLL_MS);

        const onAbandon = () => cleanup('abandon');
        abandonBtn.addEventListener('click', onAbandon);

        function cleanup(result) {
            clearInterval(checker);
            abandonBtn.removeEventListener('click', onAbandon);
            resolve(result);
        }
    });

    clearInterval(ticker);
    const { durationMs, clicks } = chrono.stop();

    await showResultPopup(outcome);
    const seq = await askSeq();

    return { result: outcome, durationMs, clicks, seq };
}

// ============================================================
// Bandeau fixe en haut
// ============================================================

function createBanner() {
    const el = document.createElement('div');
    el.className = 'tu-banner';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Test d’utilisabilité en cours');
    el.innerHTML = `
        <div class="tu-banner-top">
            <span class="tu-position"></span>
            <span class="tu-elapsed" aria-live="off">0:00</span>
            <button type="button" class="tu-abandon">Passer</button>
        </div>
        <div class="tu-scenario"></div>
    `;
    return el;
}

function updateBanner(banner, task, pos, total) {
    banner.querySelector('.tu-position').textContent = `Tâche ${pos} / ${total}`;
    banner.querySelector('.tu-scenario').textContent = task.scenario;
    banner.querySelector('.tu-elapsed').textContent = '0:00';
}

// ============================================================
// Réinitialiser l'état entre deux tâches, sans recharger la page
// ============================================================

function resetAppState(state) {
    state.startNode = null;
    state.endNode = null;
    state.targetNode = null;
    state.activeRouteNodes = [];
    state.activeRoutePaths = [];
    state.routePrefPmr = false;
    state.routePrefEnvironment = 'indoor';
    // On ne touche pas à currentFloor ni au graphe : la personne peut
    // retrouver la carte dans un état visuel raisonnable.
}

// Vide l'écran entre deux tâches : state + rendu Leaflet + champ de
// recherche + overlay de recherche. Sans ça, l'itinéraire précédent
// restait tracé par-dessus la nouvelle consigne du bandeau.
function resetAppUi(state, mapModule) {
    resetAppState(state);
    try {
        mapModule.filterMapElements(state.currentFloor);
    } catch (err) {
        console.error('[tests-utilisateurs] filterMapElements a échoué', err);
    }
    const mainSearchInput = document.querySelector('#main-search-trigger input');
    if (mainSearchInput) mainSearchInput.value = '';
    const activeSearchInput = document.getElementById('active-search-input');
    if (activeSearchInput) activeSearchInput.value = '';
    const overlay = document.getElementById('search-overlay');
    if (overlay && !overlay.classList.contains('hidden')) {
        overlay.classList.add('hidden');
    }
    const results = document.getElementById('search-results');
    if (results) results.classList.add('hidden');
    const trigger = document.getElementById('main-search-trigger');
    if (trigger) trigger.classList.remove('hidden');
}

// ============================================================
// Popup de résultat, pause, utilitaires
// ============================================================

// Popup bloquante : attend un clic sur « Continuer » avant de rendre la
// main. Garantit que la personne voit le résultat (contrairement au
// flash qui pouvait passer trop vite).
function showResultPopup(outcome) {
    return new Promise((resolve) => {
        const titles = {
            success: 'Tâche validée',
            timeout: 'Temps écoulé',
            abandon: 'Tâche passée',
        };
        const subtitles = {
            success: 'Bravo, vous avez réussi.',
            timeout: "Pas de souci, on passe à la suivante.",
            abandon: "Pas de souci, on passe à la suivante.",
        };

        const modal = document.createElement('div');
        modal.className = 'tu-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'tu-result-title');

        const content = document.createElement('div');
        content.className = `tu-modal-content tu-result tu-result-${outcome}`;

        const h2 = document.createElement('h2');
        h2.id = 'tu-result-title';
        h2.textContent = titles[outcome] || 'Terminé';
        content.appendChild(h2);

        const p = document.createElement('p');
        p.textContent = subtitles[outcome] || '';
        content.appendChild(p);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tu-btn tu-btn-primary tu-result-next';
        btn.textContent = 'Continuer';
        btn.addEventListener('click', () => {
            modal.remove();
            resolve();
        });
        content.appendChild(btn);

        modal.appendChild(content);
        document.body.appendChild(modal);
        btn.focus();
    });
}

// Modale d'intro entre deux tâches : annonce clairement « on change de
// tâche », rappelle la position dans la série et affiche le scénario.
// Bloquante tant que « Commencer » n'est pas cliqué, pour qu'on ne
// confonde pas la nouvelle consigne avec la tâche qu'on vient de finir.
function showNextTaskModal(nextTask, pos, total) {
    return new Promise((resolve) => {
        const modal = document.createElement('div');
        modal.className = 'tu-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'tu-next-title');

        const content = document.createElement('div');
        content.className = 'tu-modal-content tu-next';

        const kicker = document.createElement('div');
        kicker.className = 'tu-next-kicker';
        kicker.textContent = `Tâche ${pos} sur ${total}`;
        content.appendChild(kicker);

        const h2 = document.createElement('h2');
        h2.id = 'tu-next-title';
        h2.textContent = 'Nouvelle tâche';
        content.appendChild(h2);

        const p = document.createElement('p');
        p.className = 'tu-next-scenario';
        p.textContent = nextTask.scenario;
        content.appendChild(p);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tu-btn tu-btn-primary tu-result-next';
        btn.textContent = 'Commencer';
        btn.addEventListener('click', () => {
            modal.remove();
            resolve();
        });
        content.appendChild(btn);

        modal.appendChild(content);
        document.body.appendChild(modal);
        btn.focus();
    });
}

function waitFor(predicate, timeoutMs) {
    return new Promise((resolve, reject) => {
        const start = performance.now();
        const timer = setInterval(() => {
            if (predicate()) {
                clearInterval(timer);
                resolve();
            } else if (performance.now() - start > timeoutMs) {
                clearInterval(timer);
                reject(new Error('timeout'));
            }
        }, 100);
    });
}

function formatTime(ms) {
    const total = Math.floor(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
