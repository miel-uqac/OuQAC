/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : viewport.js
 * RÔLE : Hauteur réellement visible (clavier, barres du navigateur, zones sûres)
 * ====================================================================
 * * DESCRIPTION :
 * 100vh désigne souvent la plus grande hauteur possible (barre d'adresse
 * repliée) et ne tient pas compte du clavier : une fiche dimensionnée en vh
 * déborde alors sous le clavier. On publie donc la vraie zone visible dans
 * deux variables CSS, tenues à jour par window.visualViewport :
 *   --vvh     hauteur visible, en pixels
 *   --vv-top  décalage du haut de la zone visible (iOS fait défiler la page)
 * et l'attribut data-compact quand la zone visible fait moins de 440 px.
 * Les zones sûres (encoche, barre système) restent gérées en CSS par env().
 * * FONCTIONS PRINCIPALES :
 * - bindViewport(onChange) : applique les variables et prévient à chaque changement.
 **/

export function bindViewport(onChange = () => {}) {
    const root = document.documentElement;
    const vv = window.visualViewport;
    let frame = 0;

    // PWA installée (iOS) : visualViewport.height omet parfois la zone sous la barre d'accueil, d'où
    // une bande blanche en bas. 100lvh donne la hauteur plein écran ; on la prend tant qu'aucun
    // clavier n'est ouvert (écart faible avec la zone visible).
    const standalone = window.navigator.standalone === true ||
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    let probe = null;
    if (standalone) {
        probe = document.createElement('div');
        probe.setAttribute('aria-hidden', 'true');
        probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
        document.body.appendChild(probe);
    }

    const apply = () => {
        frame = 0;
        let height = Math.round(vv ? vv.height : window.innerHeight);
        if (probe) {
            const full = probe.offsetHeight;
            if (full > height && full - height < 120) height = full;
        }
        const top = Math.round(vv ? vv.offsetTop : 0);
        root.style.setProperty('--vvh', `${height}px`);
        root.style.setProperty('--vv-top', `${top}px`);
        // Zone très basse (clavier ouvert, paysage) : la fiche prend toute la hauteur
        root.toggleAttribute('data-compact', height < 440);
        onChange({ height, top });
    };
    const schedule = () => {
        if (!frame) frame = requestAnimationFrame(apply);
    };

    if (vv) {
        vv.addEventListener('resize', schedule);
        vv.addEventListener('scroll', schedule);
    }
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    apply();
    // Les changements suivants (clavier, rotation) sont animés par le CSS ; pas le premier calcul
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('vv-animate')));
}
