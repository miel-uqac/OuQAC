/**
 * ====================================================================
 * APPLICATION : OuQAC - Panel Communauté
 * FICHIER : pwa.js
 * RÔLE : Enregistre le service worker et relaie son état à l'app
 * ====================================================================
 * Émet trois événements custom sur window :
 *  - ouqac:cache-progress { loaded, total }  (optionnel, émis par sw.js via postMessage)
 *  - ouqac:cache-ready                       (précache réussi)
 *  - ouqac:cache-error                       (échec de précache)
 * main.js écoute ces événements pour piloter la bannière "Disponible hors ligne".
 **/

(function registerSW() {
    if (!('serviceWorker' in navigator)) return;

    const dispatch = (type, detail) => {
        window.dispatchEvent(new CustomEvent(type, { detail }));
    };

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(reg => {
                console.log('[PWA] SW enregistré, scope :', reg.scope);

                // On garde une référence pour que main.js puisse demander un (re)précache
                window.__ouqacSW = reg;

                reg.addEventListener('updatefound', () => {
                    const next = reg.installing;
                    if (!next) return;
                    next.addEventListener('statechange', () => {
                        if (next.state === 'activated') dispatch('ouqac:sw-activated');
                    });
                });

                navigator.serviceWorker.addEventListener('message', (event) => {
                    const data = event.data || {};
                    if (data.type === 'cache-progress') dispatch('ouqac:cache-progress', data);
                    else if (data.type === 'cache-ready') dispatch('ouqac:cache-ready', data);
                    else if (data.type === 'cache-error') dispatch('ouqac:cache-error', data);
                });
            })
            .catch(err => {
                console.warn("[PWA] Service worker indisponible dans ce contexte :", err && err.message);
                // Pas d'erreur de cache : juste pas de hors-ligne possible ici
                dispatch('ouqac:sw-unavailable', { message: err && err.message });
            });
    });
})();
