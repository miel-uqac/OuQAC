/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : trace.js
 * RÔLE : Trace des actions de la personne pendant une tâche
 * ====================================================================
 *
 * Complète le temps et les clics (efficience) par la « nature des
 * erreurs » : combien de fois la personne a changé de départ, d'arrivée
 * ou de lieu cherché, activé ou coupé le mode PMR, changé de niveau,
 * lancé puis fermé un itinéraire.
 *
 * On observe l'objet `state` de l'application toutes les 150 ms, sans le
 * modifier. Deux changements plus rapprochés que l'échantillonnage
 * seraient vus comme un seul : l'ordre de grandeur reste fiable, pas le
 * décompte exact. À rapporter comme tel.
 */

const SAMPLE_MS = 150;

function nameOf(node) {
    return node?.userData?.name ?? node?.name ?? null;
}

export class Trace {
    constructor(state) {
        this._state = state;
        this._timer = null;
        this._prev = null;
        this.counts = {
            startChanges: 0,
            endChanges: 0,
            targetChanges: 0,
            pmrToggles: 0,
            floorChanges: 0,
            routesComputed: 0,
            routesClosed: 0,
        };
    }

    _snapshot() {
        const s = this._state;
        return {
            start: nameOf(s.startNode),
            end: nameOf(s.endNode),
            target: nameOf(s.targetNode),
            pmr: s.routePrefPmr === true,
            floor: String(s.currentFloor),
            hasRoute: (s.activeRouteNodes?.length ?? 0) > 0,
        };
    }

    start() {
        this._prev = this._snapshot();
        this._timer = setInterval(() => this._tick(), SAMPLE_MS);
    }

    _tick() {
        const now = this._snapshot();
        const prev = this._prev;
        const c = this.counts;
        // On ne compte que les choix posés (un champ qu'on vide n'est pas une erreur)
        if (now.start && now.start !== prev.start) c.startChanges += 1;
        if (now.end && now.end !== prev.end) c.endChanges += 1;
        if (now.target && now.target !== prev.target) c.targetChanges += 1;
        if (now.pmr !== prev.pmr) c.pmrToggles += 1;
        if (now.floor !== prev.floor) c.floorChanges += 1;
        if (now.hasRoute && !prev.hasRoute) c.routesComputed += 1;
        if (!now.hasRoute && prev.hasRoute) c.routesClosed += 1;
        this._prev = now;
    }

    stop() {
        clearInterval(this._timer);
        this._tick();
        return { ...this.counts };
    }
}
