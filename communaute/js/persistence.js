/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : persistence.js
 * RÔLE : Sauvegarde locale du trajet et des préférences
 * ====================================================================
 * DESCRIPTION :
 * Garde dans localStorage ce qu'il faut pour reprendre un trajet après
 * verrouillage, rechargement, ou fermeture puis réouverture. On stocke
 * uniquement des identifiants (noeuds) et des booléens, jamais les
 * objets Leaflet : à la reprise, main.js retrouve les noeuds par id.
 *
 * Structure stockée :
 * {
 *   version: 1,
 *   destinationId: "node_...",
 *   originId: "node_...",
 *   prefNoStairs: true|false,
 *   screen: "map|place|origin|preview|guide|arrived",
 *   stepIndex: 0,
 *   updatedAt: 1735000000000
 * }
 **/

const KEY = 'ouqac.session.v1';
const VERSION = 1;

function readStorage() {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}

export function loadSession() {
    const storage = readStorage();
    if (!storage) return null;
    try {
        const raw = storage.getItem(KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || data.version !== VERSION) return null;
        return data;
    } catch {
        return null;
    }
}

export function saveSession(partial) {
    const storage = readStorage();
    if (!storage) return;
    try {
        const current = loadSession() || { version: VERSION };
        const next = { ...current, ...partial, version: VERSION, updatedAt: Date.now() };
        storage.setItem(KEY, JSON.stringify(next));
    } catch {
        // quota dépassé ou storage bloqué : on ignore, pas de régression visible
    }
}

export function clearSession() {
    const storage = readStorage();
    if (!storage) return;
    try {
        storage.removeItem(KEY);
    } catch {
        // ignore
    }
}
