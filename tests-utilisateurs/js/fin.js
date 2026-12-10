/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : fin.js
 * RÔLE : Questionnaire final (SUS + ouvertes + contexte) et envoi
 * ====================================================================
 *
 * Chargé par `fin.html`. Construit le formulaire à partir des énoncés
 * de `sus.js`, valide à la soumission, calcule le score SUS, POST le
 * payload complet vers le récepteur de l'équipe (collecte/serveur.mjs), puis affiche un écran de merci.
 *
 * Fallback : si l'envoi échoue, le participant peut toujours
 * télécharger ses réponses en JSON pour nous les transmettre à la main.
 */

import { SUS_STATEMENTS, SUS_SCALE_LABELS, calculateSusScore, susInterpretation } from './sus.js';
import { load, downloadJson, clear, startPresence } from './collecteur.js';
import { taskCountWord } from './tasks.js';

// Récepteur auto-hébergé (VPS en France), même origine que le site : voir collecte/serveur.mjs
const COLLECT_ENDPOINT = '/api/reponse';

const session = load();
if (session) startPresence(session, () => 'questionnaire');

document.getElementById('tu-count').textContent = taskCountWord();

const elSessionId = document.getElementById('sessionId');
const elForm = document.getElementById('form-final');
const elSusContainer = document.getElementById('sus-container');
const elSubmit = document.getElementById('btn-submit');
const elDownload = document.getElementById('btn-download');
const elResult = document.getElementById('result-area');
const elRestart = document.getElementById('btn-restart');
const elStatus = document.getElementById('form-status');

// ============================================================
// Gestion du cas où aucune session n'est en localStorage
// ============================================================

if (!session) {
    elSessionId.textContent = 'aucune session trouvée';
    elForm.style.display = 'none';
    elDownload.disabled = true;
    const warn = document.createElement('p');
    warn.className = 'tu-note';
    warn.textContent = "Il semble que vous n'ayez pas fait le parcours de tâches dans ce navigateur. Repassez par la page d'accueil pour commencer.";
    document.querySelector('.tu-page-wrap').insertBefore(warn, elForm);
} else {
    elSessionId.textContent = session.sessionId;
    buildSusInputs();
    elForm.addEventListener('submit', onSubmit);
    elDownload.addEventListener('click', () => downloadJson(session));
    if (session.submittedAt) onSuccess(session.susScore);
}

elRestart.addEventListener('click', (e) => {
    e.preventDefault();
    clear();
    location.href = './';
});

// ============================================================
// Construction dynamique des 10 énoncés SUS
// ============================================================

function buildSusInputs() {
    const frag = document.createDocumentFragment();
    SUS_STATEMENTS.forEach((statement, index) => {
        const row = document.createElement('fieldset');
        row.className = 'tu-sus-row';

        const legend = document.createElement('legend');
        legend.className = 'tu-sus-statement';
        legend.textContent = `${index + 1}. ${statement}`;
        row.appendChild(legend);

        const scale = document.createElement('div');
        scale.className = 'tu-sus-scale';

        const left = document.createElement('span');
        left.className = 'tu-sus-end-label';
        left.textContent = SUS_SCALE_LABELS.left;
        scale.appendChild(left);

        for (let v = 1; v <= 5; v++) {
            const label = document.createElement('label');
            label.className = 'tu-sus-option';
            const input = document.createElement('input');
            input.type = 'radio';
            input.name = `sus${index + 1}`;
            input.value = String(v);
            input.required = true;
            const num = document.createElement('span');
            num.className = 'tu-sus-num';
            num.textContent = String(v);
            label.appendChild(input);
            label.appendChild(num);
            scale.appendChild(label);
        }

        const right = document.createElement('span');
        right.className = 'tu-sus-end-label';
        right.textContent = SUS_SCALE_LABELS.right;
        scale.appendChild(right);

        row.appendChild(scale);
        frag.appendChild(row);
    });
    elSusContainer.appendChild(frag);
}

// ============================================================
// Soumission du formulaire
// ============================================================

async function onSubmit(event) {
    event.preventDefault();

    const formData = new FormData(elForm);

    // Récupérer les 10 réponses SUS dans l'ordre
    const susAnswers = [];
    for (let i = 1; i <= 10; i++) {
        const v = formData.get(`sus${i}`);
        if (v == null) {
            setStatus(`Il manque une réponse à l’énoncé ${i}.`, 'error');
            return;
        }
        susAnswers.push(Number(v));
    }

    const susScore = calculateSusScore(susAnswers);

    const payload = buildPayload({
        session,
        susAnswers,
        susScore,
        qDeroute: (formData.get('q_deroute') || '').toString().trim(),
        qPlu: (formData.get('q_plu') || '').toString().trim(),
        qBoutons: (formData.get('q_boutons') || '').toString().trim(),
        qMagique: (formData.get('q_magique') || '').toString().trim(),
        ctxPreviousUse: formData.get('ctx_previous_use') || '',
        ctxMapSkill: formData.get('ctx_map_skill') || '',
        ctxDevice: formData.get('ctx_device') || '',
    });

    elSubmit.disabled = true;
    setStatus("Envoi en cours…", 'info');

    try {
        const res = await fetch(COLLECT_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
            body: JSON.stringify(payload),
        });
        if (!res.ok) {
            const text = await res.text().catch(() => '');
            throw new Error(`HTTP ${res.status} ${text}`);
        }
        // On retient l'envoi : un rechargement de la page ne doit pas permettre de renvoyer
        session.submittedAt = new Date().toISOString();
        session.susScore = susScore;
        try {
            localStorage.setItem('ouqac-test-session', JSON.stringify(session));
        } catch {
            // Navigation privée ou stockage plein : pas de blocage du double envoi, sans gravité
        }
        onSuccess(susScore);
    } catch (err) {
        console.error('[tests-utilisateurs] envoi a échoué :', err);
        setStatus(
            "L’envoi automatique n’a pas abouti. Utilisez le bouton « Télécharger mes réponses » ci-dessous et envoyez-nous le fichier.",
            'error',
        );
        elSubmit.disabled = false;
        // On stocke les réponses dans la session pour le téléchargement de secours
        session.final = payload;
        try {
            localStorage.setItem('ouqac-test-session', JSON.stringify(session));
        } catch {
            // Stockage plein ou bloqué (navigation privée) : le téléchargement de secours reste possible
        }
    }
}

function onSuccess(score) {
    elForm.style.display = 'none';
    elResult.hidden = false;
    const scoreLine = document.getElementById('score-line');
    if (scoreLine && typeof score === 'number') {
        const interp = susInterpretation(score) || '';
        scoreLine.textContent = `SUS : ${score.toFixed(1)} / 100 (${interp})`;
    }
}

function setStatus(message, kind) {
    elStatus.textContent = message;
    elStatus.className = `tu-form-status tu-form-status-${kind}`;
}

function buildPayload({ session, susAnswers, susScore, qDeroute, qPlu, qBoutons, qMagique, ctxPreviousUse, ctxMapSkill, ctxDevice }) {
    const flat = {
        sessionId: session.sessionId,
        startedAt: session.startedAt,
        finishedAt: session.finishedAt || new Date().toISOString(),
        userAgent: session.userAgent,
        viewport: `${session.viewport?.width}x${session.viewport?.height}`,
        consentMode: session.consent?.mode || '',
        pilote: session.pilote ? 'oui' : 'non',
        tasksOrder: (session.tasksOrder || []).join(', '),
        q_deroute: qDeroute,
        q_plu: qPlu,
        q_boutons: qBoutons,
        q_magique: qMagique,
        ctx_previous_use: ctxPreviousUse,
        ctx_map_skill: ctxMapSkill,
        ctx_device: ctxDevice,
        susScore: susScore,
        susInterpretation: susInterpretation(susScore) || '',
    };

    // Chaque tâche à plat, ex: task_T1_result, task_T1_time_s, task_T1_clicks, task_T1_seq
    for (const t of session.tasks || []) {
        flat[`task_${t.id}_result`] = t.result;
        flat[`task_${t.id}_time_s`] = Math.round((t.durationMs || 0) / 1000);
        flat[`task_${t.id}_clicks`] = t.clicks;
        flat[`task_${t.id}_seq`] = t.seq;
        flat[`task_${t.id}_recalls`] = t.recalls ?? 0;
        for (const [key, value] of Object.entries(t.trace || {})) {
            flat[`task_${t.id}_trace_${key}`] = value;
        }
    }

    // 10 réponses SUS à plat, sus1 .. sus10
    susAnswers.forEach((v, i) => { flat[`sus${i + 1}`] = v; });

    // Et le JSON complet pour archive (visible dans le dashboard comme un champ unique)
    flat.rawJson = JSON.stringify({ session, susAnswers, susScore });

    return flat;
}
