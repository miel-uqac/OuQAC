/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : sheet.js
 * RÔLE : Fiche basse à trois hauteurs utiles (peek / mid / full)
 * ====================================================================
 * DESCRIPTION :
 * La fiche se manipule au doigt (barre de drag en haut) et au clavier
 * (poignée focusable, Entrée ou Espace). On ne la redimensionne pas
 * pendant le défilement interne des résultats : les touches commencent
 * un drag seulement si le contenu est en haut OU si on a saisi la poignée.
 *
 * Trois hauteurs :
 *  - peek : barre de recherche visible, carte largement dégagée
 *  - mid  : fiche + résultats / aperçu
 *  - full : fiche prend la quasi-totalité (clavier ouvert)
 **/

const HEIGHTS = ['peek', 'mid', 'full'];

export class Sheet {
    constructor(element) {
        this.el = element;
        this.handle = element.querySelector('.sheet-handle');
        this.content = element.querySelector('.sheet-content');
        this.level = 'peek';
        this.listeners = new Set();
        this._bind();
    }

    onChange(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }

    _notify() {
        this.listeners.forEach(fn => fn(this.level));
    }

    setLevel(level) {
        if (!HEIGHTS.includes(level)) return;
        if (this.level === level) return;
        this.el.classList.remove(`sheet-peek`, `sheet-mid`, `sheet-full`);
        this.el.classList.add(`sheet-${level}`);
        this.level = level;
        this._notify();
    }

    expandAtLeast(level) {
        const current = HEIGHTS.indexOf(this.level);
        const target = HEIGHTS.indexOf(level);
        if (target > current) this.setLevel(level);
    }

    collapseAtMost(level) {
        const current = HEIGHTS.indexOf(this.level);
        const target = HEIGHTS.indexOf(level);
        if (target < current) this.setLevel(level);
    }

    _bind() {
        // Clic/clavier sur la poignée : on monte d'un cran, puis on retombe à peek depuis full
        this.handle.addEventListener('click', () => {
            if (this.level === 'peek') this.setLevel('mid');
            else if (this.level === 'mid') this.setLevel('full');
            else this.setLevel('peek');
        });

        // Swipe tactile sur la poignée ou en haut du contenu
        let startY = 0;
        let currentY = 0;
        let dragging = false;
        let allowDrag = false;

        const onStart = (e) => {
            const touch = e.touches ? e.touches[0] : e;
            startY = touch.clientY;
            currentY = startY;
            const fromHandle = e.target.closest('.sheet-handle');
            const atTop = this.content.scrollTop <= 0;
            allowDrag = !!fromHandle || atTop;
            dragging = allowDrag;
            if (dragging) this.el.style.transition = 'none';
        };

        const onMove = (e) => {
            if (!dragging) return;
            const touch = e.touches ? e.touches[0] : e;
            currentY = touch.clientY;
            const diff = currentY - startY;
            // On n'autorise que le drag vertical limité
            const t = Math.max(-200, Math.min(200, diff));
            this.el.style.transform = `translateY(${Math.max(0, t) * 0.35}px)`;
            // Vers le haut : on fait grossir, vers le bas : on fait rétrécir
            // (géré au touchend pour éviter les saccades)
        };

        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            this.el.style.transition = '';
            this.el.style.transform = '';
            const diff = currentY - startY;
            const threshold = 60;
            if (diff < -threshold) {
                // vers le haut
                if (this.level === 'peek') this.setLevel('mid');
                else if (this.level === 'mid') this.setLevel('full');
            } else if (diff > threshold) {
                // vers le bas
                if (this.level === 'full') this.setLevel('mid');
                else if (this.level === 'mid') this.setLevel('peek');
            }
        };

        this.handle.addEventListener('touchstart', onStart, { passive: true });
        this.handle.addEventListener('touchmove', onMove, { passive: true });
        this.handle.addEventListener('touchend', onEnd);

        this.content.addEventListener('touchstart', onStart, { passive: true });
        this.content.addEventListener('touchmove', onMove, { passive: true });
        this.content.addEventListener('touchend', onEnd);
    }
}
