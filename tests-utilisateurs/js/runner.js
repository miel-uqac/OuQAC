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
 *        - Reset UI complet (état de première connexion : carte vide,
 *          étage 0, vue recentrée, aucun itinéraire)
 *        - Afficher la modale « Nouvelle tâche » avec la consigne
 *        - Chrono invisible qui tourne en arrière-plan
 *        - Vérifier le prédicat `task.check(state)` toutes les 500 ms
 *        - Au succès / timeout / abandon : popup bloquante + SEQ
 *   3. Rediriger vers fin.html pour le SUS et l'envoi
 *
 * Le runner survit à un rafraîchissement : la session est persistée
 * dans localStorage à chaque étape.
 *
 * Un bouton flottant « T » (en haut à droite de l'écran) permet à
 * tout moment de rouvrir la modale de rappel de consigne, avec le
 * temps écoulé et un bouton « Passer la tâche ».
 */

import { tasks as ALL_TASKS } from './tasks.js';
import { Chrono } from './chrono.js';
import { askSeq } from './seq.js';
import { load, save } from './collecteur.js';

const POLL_MS = 500;
const WAIT_GRAPH_TIMEOUT_MS = 15_000;
const INITIAL_COORDS = [48.4204, -71.0526];
const INITIAL_ZOOM = 17;
const INITIAL_FLOOR = '0';

// État partagé entre runner et bouton de rappel (mis à jour à chaque
// nouvelle tâche). Le bouton « T » ouvre une modale qui lit ces
// valeurs pour afficher la bonne consigne et le temps écoulé.
const current = {
    task: null,
    pos: 0,
    total: 0,
    chrono: null,
    onAbandon: null,
};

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

    const taskButton = createTaskButton();
    taskButton.addEventListener('click', openRecallModal);
    document.body.appendChild(taskButton);

    for (let i = 0; i < session.tasksOrder.length; i++) {
        const id = session.tasksOrder[i];

        // Reprise après rafraîchissement : on saute ce qui est déjà fait
        if (session.tasks.find((t) => t.id === id)) continue;

        const task = ALL_TASKS.find((t) => t.id === id);
        if (!task) continue;

        // Avant CHAQUE tâche : revenir à l'état de première connexion
        // (carte vide, étage par défaut, vue recentrée) puis afficher
        // la consigne dans une modale bloquante. Sans ça, la personne
        // pouvait croire enchaîner dans la même tâche que la précédente.
        resetAppUi(state, mapModule);
        updateTaskButton(taskButton, i + 1, session.tasksOrder.length);
        await showNextTaskModal(task, i + 1, session.tasksOrder.length);

        const result = await runTask(task, state, i + 1, session.tasksOrder.length);
        session.tasks.push({ id: task.id, ...result });
        save(session);
    }

    session.finishedAt = new Date().toISOString();
    save(session);

    taskButton.remove();
    location.href = '../tests-utilisateurs/fin.html';
}

// ============================================================
// Déroulement d'une tâche
// ============================================================

async function runTask(task, state, pos, total) {
    const chrono = new Chrono();
    chrono.start();

    current.task = task;
    current.pos = pos;
    current.total = total;
    current.chrono = chrono;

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

        current.onAbandon = () => cleanup('abandon');

        function cleanup(result) {
            clearInterval(checker);
            current.onAbandon = null;
            resolve(result);
        }
    });

    const { durationMs, clicks } = chrono.stop();

    // Ferme la modale de rappel si elle est restée ouverte
    document.querySelector('.tu-modal .tu-recall')?.closest('.tu-modal')?.remove();

    await showResultPopup(outcome);
    const seq = await askSeq();

    current.task = null;
    current.chrono = null;

    return { result: outcome, durationMs, clicks, seq };
}

// ============================================================
// Bouton flottant « T » et modale de rappel de consigne
// ============================================================

function createTaskButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tu-task-btn';
    btn.setAttribute('aria-label', 'Rappeler la consigne de la tâche');
    btn.setAttribute('title', 'Rappeler la consigne');

    const letter = document.createElement('span');
    letter.className = 'tu-task-btn-letter';
    letter.textContent = 'T';
    btn.appendChild(letter);

    const badge = document.createElement('span');
    badge.className = 'tu-task-btn-badge';
    btn.appendChild(badge);

    return btn;
}

function updateTaskButton(btn, pos, total) {
    const badge = btn.querySelector('.tu-task-btn-badge');
    if (badge) badge.textContent = `${pos}/${total}`;
}

// Ouvre la modale de rappel. Non bloquante : on peut la fermer sans
// enchaîner, ou déclencher l'abandon de la tâche. S'il n'y a pas de
// tâche en cours (entre deux tâches, formulaire final), ne fait rien.
function openRecallModal() {
    if (!current.task || !current.chrono) return;
    if (document.querySelector('.tu-modal .tu-recall')) return;

    const modal = document.createElement('div');
    modal.className = 'tu-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'tu-recall-title');

    const content = document.createElement('div');
    content.className = 'tu-modal-content tu-recall';

    const kicker = document.createElement('div');
    kicker.className = 'tu-next-kicker';
    kicker.textContent = `Tâche ${current.pos} sur ${current.total}`;
    content.appendChild(kicker);

    const h2 = document.createElement('h2');
    h2.id = 'tu-recall-title';
    h2.textContent = 'Rappel de la consigne';
    content.appendChild(h2);

    const p = document.createElement('p');
    p.className = 'tu-next-scenario';
    p.textContent = current.task.scenario;
    content.appendChild(p);

    const timer = document.createElement('p');
    timer.className = 'tu-recall-timer';
    timer.textContent = `Temps écoulé : ${formatTime(current.chrono.elapsedMs())}`;
    content.appendChild(timer);

    const actions = document.createElement('div');
    actions.className = 'tu-recall-actions';

    const passBtn = document.createElement('button');
    passBtn.type = 'button';
    passBtn.className = 'tu-btn';
    passBtn.textContent = 'Passer la tâche';
    passBtn.addEventListener('click', () => {
        modal.remove();
        current.onAbandon?.();
    });
    actions.appendChild(passBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'tu-btn tu-btn-primary';
    closeBtn.textContent = 'Reprendre';
    closeBtn.addEventListener('click', () => modal.remove());
    actions.appendChild(closeBtn);

    content.appendChild(actions);
    modal.appendChild(content);
    document.body.appendChild(modal);
    closeBtn.focus();
}

// ============================================================
// Reset de l'UI : carte à l'état de première connexion
// ============================================================

function resetAppState(state) {
    state.startNode = null;
    state.endNode = null;
    state.targetNode = null;
    state.activeRouteNodes = [];
    state.activeRoutePaths = [];
    state.routePrefPmr = false;
    state.routePrefEnvironment = 'indoor';
}

// Remet la carte, l'étage et la recherche dans l'état où la personne
// les trouve à la première connexion : plus d'itinéraire, plus de
// marker ciblé, étage 0, vue recentrée sur l'UQAC, champ de recherche
// vide, overlay de recherche fermé.
function resetAppUi(state, mapModule) {
    resetAppState(state);
    try {
        if (typeof mapModule.setFloor === 'function') {
            mapModule.setFloor(INITIAL_FLOOR);
        }
        if (mapModule.map && typeof mapModule.map.setView === 'function') {
            mapModule.map.setView(INITIAL_COORDS, INITIAL_ZOOM, { animate: false });
        }
        if (typeof mapModule.filterMapElements === 'function') {
            mapModule.filterMapElements(state.currentFloor);
        }
    } catch (err) {
        console.error('[tests-utilisateurs] reset de la carte a échoué', err);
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
// Modales : résultat de tâche, intro de tâche
// ============================================================

// Popup bloquante après chaque tâche : attend un clic sur
// « Continuer » avant d'enchaîner sur le SEQ.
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

// Modale d'intro AVANT chaque tâche (y compris la première) : annonce
// clairement « on est sur une nouvelle tâche », rappelle la position
// dans la série et affiche le scénario. Bloquante tant que
// « Commencer » n'est pas cliqué.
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

// ============================================================
// Utilitaires
// ============================================================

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
