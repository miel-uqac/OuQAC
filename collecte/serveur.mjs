/**
 * ====================================================================
 * APPLICATION : OùQAC - Collecte des réponses du test d'utilisabilité
 * FICHIER : serveur.mjs
 * RÔLE : Reçoit le POST de tests-utilisateurs/js/fin.js et l'ajoute à un fichier
 * ====================================================================
 * Remplace Formspree : les réponses restent sur le serveur de l'équipe.
 * - POST /api/reponse : une soumission JSON « à plat » (voir buildPayload dans fin.js) ;
 *   elle est ajoutée telle quelle, avec la date de réception, en une ligne de
 *   reponses.jsonl (un objet JSON par ligne).
 * - POST /api/presence : signal envoyé toutes les 20 s pendant le test (session, tâche en cours).
 *   Gardé en mémoire ; seule la première apparition d'une session est écrite (sessions.jsonl).
 * - GET  /api/tableau (+ /donnees) : tableau de bord en direct, protégé par mot de passe
 *   (DASHBOARD_PASSWORD ; sans lui, le tableau est désactivé).
 * - GET  /api/sante   : « ok », pour vérifier que le service tourne.
 *
 * Protections : taille maximale, champs bornés, une session ne s'enregistre qu'une
 * fois (renvoi du même sessionId = ignoré, pas d'erreur), limite de débit.
 * Données personnelles : l'adresse IP ne sert qu'à limiter le débit, en mémoire. Elle
 * n'est ni écrite dans le fichier ni journalisée. Aucune dépendance npm (Node 20+).
 *
 * Variables : PORT (8080), DATA_DIR (./data), TRUST_PROXY (1 : lire X-Forwarded-For
 * envoyé par Caddy), MAX_PER_MINUTE (60 par adresse), DASHBOARD_PASSWORD.
 **/
import { createServer } from 'node:http';
import { appendFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash, timingSafeEqual } from 'node:crypto';
import { buildDashboard, PAGE } from './tableau.mjs';
import { tasks } from '../tests-utilisateurs/js/tasks.js';

const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = process.env.DATA_DIR || './data';
const FILE = join(DATA_DIR, 'reponses.jsonl');
const MAX_BYTES = 200_000;
const MAX_FIELDS = 400;
const MAX_TEXT = 6000;
const MAX_PER_MINUTE = Number(process.env.MAX_PER_MINUTE || 60);
const PASSWORD = process.env.DASHBOARD_PASSWORD || '';
const SESSIONS_FILE = join(DATA_DIR, 'sessions.jsonl');
const TRUST_PROXY = process.env.TRUST_PROXY !== '0';

mkdirSync(DATA_DIR, { recursive: true });

// Identifiants de session déjà reçus (relus au démarrage : un redémarrage ne crée pas de doublon)
const seen = new Set();
if (existsSync(FILE)) {
    for (const line of readFileSync(FILE, 'utf8').split('\n')) {
        try { seen.add(JSON.parse(line).sessionId); } catch { /* ligne vide ou abîmée */ }
    }
}

// Sessions vues (première apparition) et derniers signaux de présence
const started = {};
const presence = {};
if (existsSync(SESSIONS_FILE)) {
    for (const line of readFileSync(SESSIONS_FILE, 'utf8').split('\n')) {
        try { const s = JSON.parse(line); started[s.sessionId] = { firstSeen: s.firstSeen, pilote: Boolean(s.pilote) }; } catch { /* ligne vide */ }
    }
}
const categories = new Map(tasks.map((t) => [t.id, t.category]));

function rowsOnDisk() {
    if (!existsSync(FILE)) return [];
    return readFileSync(FILE, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

function authorized(req) {
    if (!PASSWORD) return false;
    const header = String(req.headers.authorization || '');
    if (!header.startsWith('Basic ')) return false;
    const given = Buffer.from(header.slice(6), 'base64').toString('utf8');
    const password = given.slice(given.indexOf(':') + 1);
    const digest = (x) => createHash('sha256').update(x).digest();
    return timingSafeEqual(digest(password), digest(PASSWORD));
}

// Bornes de mémoire : au plus 20 000 sessions retenues, les signaux de présence de plus d'une heure sont purgés
const MAX_SESSIONS = 20_000;
function purgePresence(now) {
    for (const id of Object.keys(presence)) if (now - presence[id].lastSeen > 3_600_000) delete presence[id];
}

// Limite de débit en mémoire : adresse -> horodatages de la dernière minute
const hits = new Map();
function tooMany(ip, max = MAX_PER_MINUTE) {
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > 60_000) hits.delete(k);
    return recent.length > max;
}

/**
 * Vérifie et nettoie une soumission. Retourne l'objet à enregistrer ou null.
 * On garde les clés simples (lettres, chiffres, _ et -) avec des valeurs texte,
 * nombre ou booléen bornées ; tout le reste est ignoré.
 */
export function sanitize(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
    const out = {};
    let count = 0;
    for (const [key, value] of Object.entries(body)) {
        if (!/^[A-Za-z0-9_-]{1,80}$/.test(key) || key.startsWith('_')) continue;
        if (++count > MAX_FIELDS) return null;
        if (typeof value === 'string') out[key] = value.slice(0, MAX_TEXT);
        else if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
        else if (typeof value === 'boolean') out[key] = value;
        else if (value === null) out[key] = '';
    }
    if (!/^[A-Za-z0-9-]{4,40}$/.test(String(out.sessionId || ''))) return null;
    return out;
}

function send(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
}

// Signal de présence : mémoire seulement, plus la première apparition de la session sur disque
function recordPresence(res, clean) {
    const now = Date.now();
    const id = clean.sessionId;
    const pilote = clean.pilote === true || clean.pilote === 'oui';
    purgePresence(now);
    if (!started[id] && Object.keys(started).length < MAX_SESSIONS) {
        started[id] = { firstSeen: new Date(now).toISOString(), pilote };
        try { appendFileSync(SESSIONS_FILE, JSON.stringify({ sessionId: id, ...started[id] }) + '\n'); } catch { /* le suivi en direct n'est pas critique */ }
    }
    if (!started[id] && !presence[id] && Object.keys(presence).length >= MAX_SESSIONS) { res.writeHead(204); return res.end(); }
    presence[id] = { lastSeen: now, pilote, task: /^[A-Za-z0-9_-]{1,20}$/.test(String(clean.task || '')) ? String(clean.task) : null };
    res.writeHead(204, { 'Cache-Control': 'no-store' });
    res.end();
}

export function createCollector() {
    return createServer((req, res) => {
        const path = (req.url || '').split('?')[0];
        if (req.method === 'GET' && path === '/api/sante') return send(res, 200, { ok: true });

        const forwarded = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() : '';
        const ip = forwarded || req.socket.remoteAddress || '?';

        if (path === '/api/tableau' || path === '/api/tableau/donnees') {
            if (!PASSWORD) return send(res, 404, { ok: false });
            if (req.method !== 'GET') return send(res, 405, { ok: false });
            if (!authorized(req)) {
                if (tooMany('auth:' + ip, 10)) return send(res, 429, { ok: false });
                res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Suivi du test OuQAC"', 'Cache-Control': 'no-store' });
                return res.end();
            }
            if (path === '/api/tableau') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'" });
                return res.end(PAGE);
            }
            return send(res, 200, buildDashboard({ rows: rowsOnDisk(), started, presence, categoryOf: (id) => categories.get(id) }));
        }

        if (path !== '/api/reponse' && path !== '/api/presence') return send(res, 404, { ok: false });
        if (req.method !== 'POST') return send(res, 405, { ok: false });
        if (tooMany(ip)) return send(res, 429, { ok: false, error: 'trop de requêtes' });

        const chunks = [];
        let size = 0;
        let refused = false;
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > MAX_BYTES) { refused = true; req.destroy(); return; }
            chunks.push(chunk);
        });
        req.on('error', () => {});
        req.on('end', () => {
            if (refused) return;
            let body;
            try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(res, 400, { ok: false, error: 'JSON invalide' }); }
            const clean = sanitize(body);
            if (!clean) return send(res, 422, { ok: false, error: 'soumission invalide' });
            if (path === '/api/presence') return recordPresence(res, clean);
            // Même session renvoyée : déjà enregistrée, on répond « ok » pour ne pas inquiéter la personne
            if (seen.has(clean.sessionId)) return send(res, 200, { ok: true, duplicate: true });
            if (seen.size >= MAX_SESSIONS) return send(res, 503, { ok: false, error: 'plein' });
            try {
                appendFileSync(FILE, JSON.stringify({ ...clean, receivedAt: new Date().toISOString() }) + '\n');
            } catch (err) {
                console.error('écriture impossible :', err.code);
                return send(res, 500, { ok: false });
            }
            seen.add(clean.sessionId);
            send(res, 200, { ok: true });
        });
    });
}

// Lancement direct (node collecte/serveur.mjs) ; l'import par les tests ne démarre rien
if (process.argv[1]?.endsWith('serveur.mjs')) {
    createCollector().listen(PORT, '0.0.0.0', () => console.log(`collecte prête sur :${PORT}, fichier ${FILE}`));
}
