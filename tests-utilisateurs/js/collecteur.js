/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : collecteur.js
 * RÔLE : Session en localStorage, export JSON pour la personne
 * ====================================================================
 *
 * La session reste dans le navigateur du participant. Elle n'est jamais
 * envoyée automatiquement. En fin de parcours, la personne peut la
 * télécharger (bouton dans fin.html) et l'envoyer par courriel ou
 * Discord à l'équipe.
 *
 * Le format du JSON est documenté dans
 * docs/tests-utilisabilite/03-mesures.md.
 */

const STORAGE_KEY = 'ouqac-test-session';

export function createSession({ sessionId, mode = 'non-modere', pilote = false } = {}) {
    const session = {
        sessionId,
        startedAt: new Date().toISOString(),
        finishedAt: null,
        userAgent: navigator.userAgent,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        consent: { acceptedAt: new Date().toISOString(), mode },
        pilote,
        tasksOrder: [],
        tasks: [],
    };
    save(session);
    return session;
}

export function load() {
    const raw = localStorage.getItem(STORAGE_KEY);
    try {
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function save(session) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clear() {
    localStorage.removeItem(STORAGE_KEY);
}

// Ce que l'application (PWA) retient d'elle-même entre deux chargements : trajet
// et fiche en cours (reprise), lieux récents (suggestions de recherche), onglet.
// À vider avant chaque tâche : sinon la page rechargée rouvrirait la fiche ou le
// niveau de la tâche précédente et proposerait ses lieux. Les préférences
// (type de chemin choisi en T5, sans escalier, vibration) sont vidées aussi : le
// choix « Extérieur » d'une tâche ne doit pas rester pour la suivante.
const APP_MEMORY = { local: ['ouqac.session.v1', 'ouqac.recents.v1', 'ouqac.prefs.v1'], session: ['ouqac.tab'] };

export function clearAppMemory() {
    for (const key of APP_MEMORY.local) {
        try { localStorage.removeItem(key); } catch { /* stockage bloqué : sans gravité */ }
    }
    for (const key of APP_MEMORY.session) {
        try { sessionStorage.removeItem(key); } catch { /* idem */ }
    }
}

export function downloadJson(session, filename) {
    const name = filename || `ouqac-test-${session.sessionId}.json`;
    const blob = new Blob([JSON.stringify(session, null, 2)], {
        type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

export function newSessionId() {
    // Deux segments de 4 caractères alphanumériques, sans caractères
    // ambigus (ni O/0, ni I/l). Suffisant pour distinguer quelques
    // dizaines de sessions.
    const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
    const pick = () => alphabet[Math.floor(Math.random() * alphabet.length)];
    const seg = () => Array.from({ length: 4 }, pick).join('');
    return `${seg()}-${seg()}`;
}

// Scénario « déjà commencé » : écrit le trajet au format de reprise du PWA
// (communaute/js/persistence.js, clé 'ouqac.session.v1', version 1) puis marque
// l'onglet comme déjà ouvert, ce qui fait reprendre le trajet automatiquement au
// prochain chargement (flow.js : shouldAutoResume). À appeler APRÈS clearAppMemory.
export function presetTrip({ originId, destinationId, screen = 'guide', stepIndex = 0, noStairs = false, autoResume = true }) {
    localStorage.setItem('ouqac.session.v1', JSON.stringify({
        version: 1,
        destinationId,
        finalId: null,
        originId,
        noStairs,
        screen,
        stepIndex,
        updatedAt: Date.now(),
    }));
    // Sans le marqueur d'onglet, le PWA propose « Reprendre » au lieu de reprendre seul
    if (autoResume) sessionStorage.setItem('ouqac.tab', '1');
    else sessionStorage.removeItem('ouqac.tab');
}

/**
 * Signal de présence : toutes les 20 s, l'équipe voit combien de personnes sont en
 * cours et à quelle tâche (tableau de bord en direct). Envoie l'identifiant de session
 * et la tâche, rien d'autre. Un échec est sans importance : le test continue.
 * `getTask` retourne l'identifiant de la tâche en cours (ou 'questionnaire', ou null).
 */
export function startPresence(session, getTask) {
    const send = () => {
        fetch('/api/presence', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            keepalive: true,
            body: JSON.stringify({ sessionId: session.sessionId, pilote: Boolean(session.pilote), task: getTask() }),
        }).catch(() => {});
    };
    send();
    return setInterval(send, 20_000);
}
