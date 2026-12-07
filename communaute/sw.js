/**
 * ====================================================================
 * APPLICATION : OuQAC - Panel Communauté
 * FICHIER : sw.js
 * RÔLE : Service worker (fonctionnement hors ligne)
 * ====================================================================
 * Installation : télécharge un à un les fichiers de PRECACHE_URLS et
 *   envoie "cache-progress" aux pages au fur et à mesure, puis
 *   "cache-ready" si tout est cache, ou "cache-error" sinon. L'interface
 *   n'affiche "Disponible hors ligne" qu'après un succes complet.
 * Activation  : supprime les anciens caches et prend le controle.
 * Fetch       : "cache d'abord" pour les plans et les CDN versionnes,
 *               "reseau d'abord" pour le reste avec repli sur le cache.
 **/

const CACHE_PREFIX = 'ouqac-';
// Incrementer quand PRECACHE_URLS change
const CACHE_VERSION = 'ouqac-v3';

const PRECACHE_URLS = [
    // Page et identite
    './',
    'style.css',
    'manifest.webmanifest',
    'icons/icon.svg',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',

    // JS du panel
    'js/main.js',
    'js/config.js',
    'js/map.js',
    'js/state.js',
    'js/pwa.js',
    'js/persistence.js',
    'js/sheet.js',
    'js/stepGrouper.js',
    'js/controllers/dataController.js',
    'js/controllers/nodeController.js',
    'js/controllers/pathController.js',
    'js/controllers/routeController.js',
    'js/views/ui.js',

    // Shared
    '../shared/js/config.js',
    '../shared/js/map.js',
    '../shared/js/places.js',
    '../shared/js/links.js',

    // Donnees
    '../graph/graph.json',

    // Plans
    '../plans/pp/pp_nv0.svg',
    '../plans/pp/pp_nv1.svg',
    '../plans/pp/pp_nv2.svg',
    '../plans/pp/pp_nv3-cropped.svg',
    '../plans/pp/pp_nv4-cropped.svg',
    '../plans/ph/ph_nv0.svg',
    '../plans/ph/ph_nv1.svg',
    '../plans/ph/ph_nv2.svg',
    '../plans/pss/pss_nv1.svg',
    '../plans/pss/pss_nv2.svg',

    // CDN
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    'https://cdn.jsdelivr.net/npm/leaflet-imageoverlay-rotated@0.1.4/Leaflet.ImageOverlay.Rotated.js',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-solid-900.woff2',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-regular-400.woff2'
];

const CDN_HOSTS = ['unpkg.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com'];

function toPrecacheRequest(url) {
    return new Request(url, { mode: 'cors', cache: 'no-cache' });
}

async function broadcast(message) {
    const clients = await self.clients.matchAll({ includeUncontrolled: true });
    clients.forEach(client => client.postMessage(message));
}

async function precacheAll() {
    const cache = await caches.open(CACHE_VERSION);
    const total = PRECACHE_URLS.length;
    let loaded = 0;
    let failed = [];

    for (const url of PRECACHE_URLS) {
        try {
            const req = toPrecacheRequest(url);
            const resp = await fetch(req);
            if (!resp || !resp.ok) throw new Error(`HTTP ${resp && resp.status}`);
            await cache.put(req, resp);
        } catch (err) {
            failed.push({ url, message: err && err.message });
        }
        loaded++;
        if (loaded % 3 === 0 || loaded === total) {
            await broadcast({ type: 'cache-progress', loaded, total });
        }
    }

    if (failed.length === 0) {
        await broadcast({ type: 'cache-ready', total });
    } else {
        await broadcast({ type: 'cache-error', failed, total });
        // On garde la version pour pouvoir servir ce qu'on a quand meme
    }
}

self.addEventListener('install', (event) => {
    event.waitUntil(precacheAll().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys
                    .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION)
                    .map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('message', (event) => {
    const data = event.data || {};
    if (data.type === 'retry-precache') {
        event.waitUntil(precacheAll());
    } else if (data.type === 'skip-waiting') {
        self.skipWaiting();
    }
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    const sameOrigin = url.origin === self.location.origin;

    if ((sameOrigin && url.pathname.includes('/plans/')) || CDN_HOSTS.includes(url.hostname)) {
        event.respondWith(cacheFirst(request));
    } else if (sameOrigin) {
        event.respondWith(networkFirst(request));
    }
});

async function cacheFirst(request) {
    const cached = await caches.match(request, { ignoreVary: true });
    if (cached) return cached;
    const response = await fetch(request);
    await putInCache(request, response);
    return response;
}

async function networkFirst(request) {
    try {
        const response = await fetch(request);
        await putInCache(request, response);
        return response;
    } catch (error) {
        const cached = await caches.match(request, { ignoreVary: true });
        if (cached) return cached;
        if (request.mode === 'navigate') {
            const page = await caches.match('./');
            if (page) return page;
        }
        throw error;
    }
}

async function putInCache(request, response) {
    if (!response || !response.ok) return;
    const cache = await caches.open(CACHE_VERSION);
    await cache.put(request, response.clone());
}
