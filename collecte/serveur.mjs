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
 * - GET  /api/sante   : « ok », pour vérifier que le service tourne.
 *
 * Protections : taille maximale, champs bornés, une session ne s'enregistre qu'une
 * fois (renvoi du même sessionId = ignoré, pas d'erreur), limite de débit.
 * Données personnelles : l'adresse IP ne sert qu'à limiter le débit, en mémoire. Elle
 * n'est ni écrite dans le fichier ni journalisée. Aucune dépendance npm (Node 20+).
 *
 * Variables : PORT (8080), DATA_DIR (./data), TRUST_PROXY (1 : lire X-Forwarded-For
 * envoyé par Caddy), MAX_PER_MINUTE (20 par adresse).
 **/
import { createServer } from 'node:http';
import { appendFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = process.env.DATA_DIR || './data';
const FILE = join(DATA_DIR, 'reponses.jsonl');
const MAX_BYTES = 200_000;
const MAX_FIELDS = 400;
const MAX_TEXT = 6000;
const MAX_PER_MINUTE = Number(process.env.MAX_PER_MINUTE || 20);
const TRUST_PROXY = process.env.TRUST_PROXY !== '0';

mkdirSync(DATA_DIR, { recursive: true });

// Identifiants de session déjà reçus (relus au démarrage : un redémarrage ne crée pas de doublon)
const seen = new Set();
if (existsSync(FILE)) {
    for (const line of readFileSync(FILE, 'utf8').split('\n')) {
        try { seen.add(JSON.parse(line).sessionId); } catch { /* ligne vide ou abîmée */ }
    }
}

// Limite de débit en mémoire : adresse -> horodatages de la dernière minute
const hits = new Map();
function tooMany(ip) {
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > 60_000) hits.delete(k);
    return recent.length > MAX_PER_MINUTE;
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

export function createCollector() {
    return createServer((req, res) => {
        const path = (req.url || '').split('?')[0];
        if (req.method === 'GET' && path === '/api/sante') return send(res, 200, { ok: true });
        if (path !== '/api/reponse') return send(res, 404, { ok: false });
        if (req.method !== 'POST') return send(res, 405, { ok: false });

        const forwarded = TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
        if (tooMany(forwarded || req.socket.remoteAddress || '?')) return send(res, 429, { ok: false, error: 'trop de requêtes' });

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
            // Même session renvoyée : déjà enregistrée, on répond « ok » pour ne pas inquiéter la personne
            if (seen.has(clean.sessionId)) return send(res, 200, { ok: true, duplicate: true });
            try {
                appendFileSync(FILE, JSON.stringify({ receivedAt: new Date().toISOString(), ...clean }) + '\n');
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
