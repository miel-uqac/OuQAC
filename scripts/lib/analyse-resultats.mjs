/**
 * ====================================================================
 * APPLICATION : OùQAC - Outils
 * FICHIER : analyse-resultats.mjs
 * RÔLE : Calculs purs pour analyser les réponses du test d'utilisabilité
 * ====================================================================
 * Sans fichier ni réseau (testable avec Node, voir tests/analyse-resultats.test.js).
 * Entrée : un fichier JSONL (récepteur de l'équipe), CSV ou JSON. Les soumissions « à plat » envoyées par tests-utilisateurs/js/fin.js
 * (champs task_T1_result, task_T1_time_s, task_T1_clicks, task_T1_seq, sus1..sus10...).
 * Aucune dépendance npm.
 **/

// ---------- Lecture de l'export ----------

// CSV (RFC 4180 : champs entre guillemets, guillemet doublé, retours à la ligne permis)
export function parseCsv(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    const src = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < src.length; i++) {
        const c = src[i];
        if (quoted) {
            if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
            else if (c === '"') quoted = false;
            else field += c;
        } else if (c === '"') quoted = true;
        else if (c === ',') { row.push(field); field = ''; }
        else if (c === '\n' || c === '\r') {
            if (c === '\r' && src[i + 1] === '\n') i++;
            row.push(field); field = '';
            if (row.some((x) => x !== '')) rows.push(row);
            row = [];
        } else field += c;
    }
    row.push(field);
    if (row.some((x) => x !== '')) rows.push(row);
    if (rows.length === 0) return [];
    const [header, ...body] = rows;
    return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] ?? ''])));
}

// JSON : un tableau, ou { submissions: [...] } (export JSON)
export function parseJson(text) {
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : data.submissions || data.data || [];
    return list.map((x) => x.data ?? x);
}

// JSONL : un objet JSON par ligne (fichier du récepteur collecte/serveur.mjs)
export function parseJsonl(text) {
    return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => JSON.parse(l));
}

export function parseExport(text, filename = '') {
    if (filename.toLowerCase().endsWith('.jsonl')) return parseJsonl(text);
    const isJson = filename.toLowerCase().endsWith('.json') || /^\s*[[{]/.test(text);
    return isJson ? parseJson(text) : parseCsv(text);
}

// ---------- Nettoyage ----------

/**
 * Écarte les pilotes et les doublons (même sessionId : on garde le dernier envoi).
 * Retourne { kept, pilotes, doublons }.
 */
export function cleanSubmissions(rows) {
    const bySession = new Map();
    let doublons = 0;
    for (const r of rows) {
        const id = String(r.sessionId || '').trim();
        if (!id) continue;
        if (bySession.has(id)) doublons++;
        bySession.set(id, r);
    }
    const all = [...bySession.values()];
    const isPilote = (r) => String(r.pilote || '').toLowerCase() === 'oui';
    return { kept: all.filter((r) => !isPilote(r)), pilotes: all.filter(isPilote).length, doublons };
}

// ---------- Statistiques ----------

const num = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

export function median(values) {
    const v = values.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b);
    if (v.length === 0) return null;
    const mid = Math.floor(v.length / 2);
    return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

export function mean(values) {
    const v = values.filter((x) => x !== null && x !== undefined);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

// Identifiants de tâches présents dans les colonnes (T1, T2, ... triés par numéro)
export function taskIds(rows) {
    const ids = new Set();
    for (const r of rows) for (const k of Object.keys(r)) { const m = k.match(/^task_(T\d+)_result$/); if (m && r[k] !== '') ids.add(m[1]); }
    return [...ids].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

/**
 * Une ligne par tâche : n, succès, délai dépassé, passée, médianes.
 * Les temps et clics ne portent que sur les tâches réussies ; le SEQ sur toutes.
 */
export function perTask(rows, id) {
    const mine = rows.filter((r) => (r[`task_${id}_result`] || '') !== '');
    const of = (res) => mine.filter((r) => r[`task_${id}_result`] === res);
    const ok = of('success');
    return {
        id,
        n: mine.length,
        success: ok.length,
        timeout: of('timeout').length,
        abandon: of('abandon').length,
        medianTimeS: median(ok.map((r) => num(r[`task_${id}_time_s`]))),
        medianClicks: median(ok.map((r) => num(r[`task_${id}_clicks`]))),
        medianSeq: median(mine.map((r) => num(r[`task_${id}_seq`]))),
        medianSeqSuccess: median(ok.map((r) => num(r[`task_${id}_seq`]))),
        recalls: mine.reduce((a, r) => a + (num(r[`task_${id}_recalls`]) || 0), 0),
    };
}

// Regroupe les lignes par tâche en lignes par catégorie (categoryOf : id -> catégorie)
export function perCategory(taskRows, categoryOf) {
    const groups = new Map();
    for (const t of taskRows) {
        const c = categoryOf(t.id) || 'autre';
        const g = groups.get(c) || { category: c, n: 0, success: 0, timeout: 0, abandon: 0, tasks: [] };
        g.n += t.n; g.success += t.success; g.timeout += t.timeout; g.abandon += t.abandon; g.tasks.push(t.id);
        groups.set(c, g);
    }
    return [...groups.values()];
}

// SUS de Brooke : impairs (v-1), pairs (5-v), somme x 2,5 ; null si une réponse manque
export function susFromAnswers(answers) {
    if (answers.length !== 10 || answers.some((a) => a === null || a < 1 || a > 5)) return null;
    const total = answers.reduce((acc, v, i) => acc + (i % 2 === 0 ? v - 1 : 5 - v), 0);
    return total * 2.5;
}

export function susOf(row) {
    const answers = Array.from({ length: 10 }, (_, i) => num(row[`sus${i + 1}`]));
    const computed = susFromAnswers(answers);
    return computed ?? num(row.susScore);
}

// Même seuils que 03-mesures.md
export function susLabel(score) {
    if (score === null) return '';
    if (score > 80) return 'très bon';
    if (score >= 70) return 'moyen à bon';
    if (score >= 51) return 'passable';
    return 'mauvais';
}

export function countBy(rows, key) {
    const out = {};
    for (const r of rows) { const v = String(r[key] ?? '').trim() || '(vide)'; out[v] = (out[v] || 0) + 1; }
    return out;
}

// ---------- Rapport Markdown ----------

const fmt = (v, d = 0) => (v === null ? '-' : Number(v.toFixed(d)).toString().replace('.', ','));
const cell = (s) => String(s).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

export function buildReport(rawRows, { categoryOf = () => 'autre', source = '' } = {}) {
    const { kept, pilotes, doublons } = cleanSubmissions(rawRows);
    const ids = taskIds(kept);
    const tasks = ids.map((id) => perTask(kept, id));
    const cats = perCategory(tasks, categoryOf);
    const sus = kept.map(susOf).filter((x) => x !== null);
    const lines = [];
    const push = (...l) => lines.push(...l);

    push('# Résultats du test d\'utilisabilité (généré)', '');
    if (source) push(`Source : \`${source}\``, '');
    push('## Vue d\'ensemble', '',
        '| Mesure | Valeur |', '|---|---|',
        `| Participants retenus | ${kept.length} |`,
        `| Pilotes écartés | ${pilotes} |`,
        `| Doublons écartés (même sessionId) | ${doublons} |`,
        `| SUS moyen (n = ${sus.length}) | ${fmt(mean(sus), 1)} / 100 (${susLabel(mean(sus))}) |`,
        `| SUS médian | ${fmt(median(sus), 1)} |`, '');
    if (kept.length < 5) push('> Moins de 5 participants : tout résultat est indicatif.', '');

    push('## Par tâche', '',
        'Réussite en « x sur n », jamais en pourcentage. Temps et clics : tâches réussies seulement. SEQ : toutes les tâches.', '',
        '| Tâche | Catégorie | Réussies | Temps écoulé | Passées | Temps médian (s) | Clics médians | SEQ médian | Relectures |',
        '|---|---|---|---|---|---|---|---|---|');
    for (const t of tasks) {
        push(`| ${t.id} | ${categoryOf(t.id) || ''} | ${t.success} sur ${t.n} | ${t.timeout} | ${t.abandon} | ${fmt(t.medianTimeS)} | ${fmt(t.medianClicks)} | ${fmt(t.medianSeq, 1)} | ${t.recalls} |`);
    }
    push('', 'Repère SEQ : environ 5,5 sur 7. Une tâche réussie avec un SEQ bas reste un problème. Avec peu d\'observations par tâche (dénominateur « sur n »), lire surtout par catégorie.', '');

    push('## Par catégorie', '', '| Catégorie | Tâches | Réussies | Temps écoulé | Passées |', '|---|---|---|---|---|');
    for (const c of cats) push(`| ${c.category} | ${c.tasks.join(', ')} | ${c.success} sur ${c.n} | ${c.timeout} | ${c.abandon} |`);
    push('');

    push('## Questionnaire SUS', '', '| Participant | SUS | Lecture |', '|---|---|---|');
    kept.forEach((r, i) => { const s = susOf(r); push(`| P${i + 1} | ${fmt(s, 1)} | ${susLabel(s)} |`); });
    push('');

    push('## Contexte des participants', '');
    for (const [key, label] of [['ctx_device', 'Appareil'], ['ctx_previous_use', 'Avait déjà utilisé OùQAC'], ['ctx_map_skill', 'Aisance avec les cartes'], ['viewport', 'Taille d\'écran']]) {
        const c = countBy(kept, key);
        push(`- ${label} : ${Object.entries(c).map(([k, v]) => `${k} (${v})`).join(', ')}`);
    }
    push('');

    push('## Réponses ouvertes (à coder à la main)', '');
    for (const [key, label] of [['q_deroute', 'Ce qui a le plus dérouté'], ['q_plu', 'Ce qui a le plus plu'], ['q_boutons', 'Boutons ou libellés peu clairs'], ['q_magique', 'Baguette magique']]) {
        push(`### ${label}`, '');
        const answers = kept.map((r, i) => [i + 1, String(r[key] || '').trim()]).filter(([, a]) => a);
        if (answers.length === 0) push('(aucune réponse)');
        for (const [i, a] of answers) push(`- P${i} : ${cell(a)}`);
        push('');
    }

    push('## Pistes de lecture', '',
        '- Tâche avec temps écoulé ou SEQ bas chez plusieurs personnes : candidate au tableau des problèmes de `08-analyse.md`.',
        '- Beaucoup de relectures de la consigne : consigne ou interface peu claire.',
        '- Croiser avec les observations de la grille (`07-grille-observation.md`) avant de conclure.', '');
    return lines.join('\n');
}
