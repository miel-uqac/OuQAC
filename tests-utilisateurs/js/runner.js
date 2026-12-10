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
 *        - Page fraîche (rechargée après la tâche précédente) : état de
 *          première connexion, aucun panneau ouvert
 *        - Afficher la modale « Nouvelle tâche » avec la consigne
 *        - Chrono invisible qui tourne en arrière-plan
 *        - Vérifier le prédicat `task.check(state)` toutes les 500 ms
 *        - Au succès / timeout / abandon : popup bloquante + SEQ
 *   3. Rediriger vers fin.html pour le SUS et l'envoi
 *
 * Le runner survit à un rafraîchissement : la session est persistée
 * dans localStorage à chaque étape.
 *
 * Un bouton flottant « Consigne » (en haut à droite de l'écran) permet à
 * tout moment de rouvrir la modale de rappel de consigne, avec le
 * temps écoulé et un bouton « Passer la tâche ».
 */

import { tasks as ALL_TASKS } from './tasks.js';
import { Chrono } from './chrono.js';
import { askSeq } from './seq.js';
import { load, save, clearAppMemory, presetTrip } from './collecteur.js';
import { closeModal, fadeOutPage } from './modal.js';
import { Trace } from './trace.js';

const POLL_MS = 500;
const WAIT_GRAPH_TIMEOUT_MS = 15_000;

// État partagé entre runner et bouton de rappel (mis à jour à chaque
// nouvelle tâche). Le bouton « Consigne » ouvre une modale qui lit ces
// valeurs pour afficher la bonne consigne et le temps écoulé.
const current = {
    task: null,
    pos: 0,
    total: 0,
    chrono: null,
    onAbandon: null,
    recalls: 0,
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
    // Le T est ajouté au DOM de test seulement : l'application elle-même n'est
    // pas modifiée. Il se place dans la colonne des boutons ronds du PWA
    // (coin haut droit, sous l'en-tête, au-dessus du bouton de localisation).
    document.body.appendChild(taskButton);

    for (let i = 0; i < session.tasksOrder.length; i++) {
        const id = session.tasksOrder[i];

        // Reprise après rafraîchissement : on saute ce qui est déjà fait
        if (session.tasks.find((t) => t.id === id)) continue;

        const task = ALL_TASKS.find((t) => t.id === id);
        if (!task) continue;

        // Chaque tâche démarre sur une page fraîchement chargée (voir plus
        // bas : rechargement après la tâche précédente), donc dans l'état
        // de première connexion. La consigne s'affiche dans une modale
        // bloquante pour qu'on ne confonde pas avec la tâche d'avant.
        // Scénario « déjà commencé » : la page doit s'ouvrir directement sur le
        // trajet voulu. Le PWA ne lit ce trajet qu'au chargement : on l'enregistre
        // puis on recharge une fois (session.preparedTask évite la boucle).
        if (task.setup && session.preparedTask !== task.id) {
            if (prepareScenario(task, state)) {
                session.preparedTask = task.id;
                save(session);
                await fadeOutPage();
                location.reload();
                return;
            }
            console.error('[tests-utilisateurs] scénario impossible à préparer pour', task.id);
        }

        updateTaskButton(taskButton, i + 1, session.tasksOrder.length);
        await showNextTaskModal(task, i + 1, session.tasksOrder.length);

        const result = await runTask(task, state, i + 1, session.tasksOrder.length, Boolean(session.pilote));
        session.tasks.push({ id: task.id, ...result });
        save(session);

        // Tâche suivante : on recharge la page pour retrouver la carte
        // comme à la première connexion (aucun panneau ouvert, aucun
        // itinéraire, niveau 0). Le PWA restaure sinon le trajet, la fiche et le
        // niveau précédents : on vide sa mémoire juste avant. La session est en localStorage, le runner
        // reprend à la première tâche non faite.
        const remaining = session.tasksOrder.some((tid) => !session.tasks.find((t) => t.id === tid));
        if (remaining) {
            await fadeOutPage();
            // Si la tâche suivante a un scénario « déjà commencé », on le prépare ici
            // (sinon une page propre) : un seul rechargement au lieu de deux.
            const nextId = session.tasksOrder.find((tid) => !session.tasks.find((t) => t.id === tid));
            const nextTask = ALL_TASKS.find((t) => t.id === nextId);
            if (nextTask?.setup && prepareScenario(nextTask, state)) {
                session.preparedTask = nextTask.id;
                save(session);
            } else {
                clearAppMemory();
            }
            location.reload();
            return;
        }
    }

    session.finishedAt = new Date().toISOString();
    save(session);

    taskButton.remove();
    await fadeOutPage();
    location.href = '../tests-utilisateurs/fin.html';
}

// ============================================================
// Scénarios « déjà commencés »
// ============================================================

// Retrouve les identifiants de graphe des deux salles par leur nom et écrit le trajet
// de reprise. Retourne false si une salle manque (le test continue alors sans scénario).
function prepareScenario(task, state) {
    const idOf = (name) => state.nodes.find((n) => n.userData?.name === name)?.userData?.id;
    const originId = idOf(task.setup.from);
    const destinationId = idOf(task.setup.to);
    if (!originId || !destinationId) return false;
    clearAppMemory();
    presetTrip({
        originId,
        destinationId,
        screen: task.setup.screen,
        stepIndex: task.setup.stepIndex ?? 0,
    });
    return true;
}

// ============================================================
// Déroulement d'une tâche
// ============================================================

async function runTask(task, state, pos, total, pilote) {
    const chrono = new Chrono();
    chrono.start();
    const trace = new Trace(state);
    trace.start();

    current.task = task;
    current.recalls = 0;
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
    const traceCounts = trace.stop();
    const recalls = current.recalls;

    // Ferme la modale de rappel si elle est restée ouverte
    document.querySelector('.tu-modal .tu-recall')?.closest('.tu-modal')?.remove();

    // Le participant ne reçoit ni « Bravo » ni « Échec » avant la note : cela influencerait
    // son jugement de difficulté (et ajoutait un écran par tâche). Le résultat technique
    // reste dans les mesures. En mode pilote, l'écran de résultat détaillé est conservé
    // pour vérifier que la tâche s'est bien validée.
    if (pilote) await showResultPopup(outcome);
    const kickers = { success: 'Tâche terminée', timeout: 'Temps écoulé', abandon: 'Tâche passée' };
    const seq = await askSeq({ kicker: kickers[outcome] || 'Tâche terminée' });

    current.task = null;
    current.chrono = null;

    return { result: outcome, durationMs, clicks, seq, recalls, trace: traceCounts };
}

// ============================================================
// Bouton flottant « Consigne » et modale de rappel de consigne
// ============================================================

function createTaskButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tu-task-btn';
    btn.setAttribute('aria-label', 'Rappeler la consigne de la tâche');
    btn.setAttribute('title', 'Rappeler la consigne');

    const letter = document.createElement('span');
    letter.className = 'tu-task-btn-letter';
    letter.textContent = 'Consigne';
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
    current.recalls += 1;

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
        closeModal(modal);
        current.onAbandon?.();
    });
    actions.appendChild(passBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'tu-btn tu-btn-primary';
    closeBtn.textContent = 'Reprendre';
    closeBtn.addEventListener('click', () => closeModal(modal));
    actions.appendChild(closeBtn);

    content.appendChild(actions);
    modal.appendChild(content);
    document.body.appendChild(modal);
    closeBtn.focus();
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
        btn.addEventListener('click', async () => {
            btn.disabled = true;
            await closeModal(modal);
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

        if (pos === 1) {
            const hint = document.createElement('p');
            hint.className = 'tu-next-hint';
            hint.textContent = 'Le bouton « Consigne », en haut à droite de la carte, permet de relire ce texte à tout moment.';
            content.appendChild(hint);
        }

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tu-btn tu-btn-primary tu-result-next';
        btn.textContent = 'Commencer';
        btn.addEventListener('click', async () => {
            btn.disabled = true;
            await closeModal(modal);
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
