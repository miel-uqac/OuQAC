/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : chrono.js
 * RÔLE : Mesure du temps et du nombre d'interactions pendant une tâche
 * ====================================================================
 *
 * Un `pointerdown` couvre les clics souris, les touchers tactiles et le
 * stylet. On écoute en phase capture pour ne rien manquer, même si un
 * composant de l'application appelle `stopPropagation()`.
 *
 * On ne compte que les interactions avec l'application : les appuis sur
 * le bouton Consigne et dans les fenêtres du runner (consigne, résultat, SEQ)
 * sont ignorés, sinon relire la consigne gonflerait le nombre de clics.
 * C'est une information, pas une limite : aucune tâche ne s'arrête à un
 * nombre de clics, seul le temps est borné.
 */

const RUNNER_UI = '.tu-modal, .tu-task-btn';

export class Chrono {
    constructor() {
        this._startAt = null;
        this._clicks = 0;
        this._onDown = (event) => {
            if (event.target instanceof Element && event.target.closest(RUNNER_UI)) return;
            this._clicks += 1;
        };
    }

    start() {
        this._startAt = performance.now();
        this._clicks = 0;
        document.addEventListener('pointerdown', this._onDown, { capture: true });
    }

    elapsedMs() {
        return this._startAt == null ? 0 : Math.round(performance.now() - this._startAt);
    }

    stop() {
        document.removeEventListener('pointerdown', this._onDown, { capture: true });
        return {
            durationMs: this.elapsedMs(),
            clicks: this._clicks,
        };
    }
}
