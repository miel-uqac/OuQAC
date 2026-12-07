/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : ui.js (Views)
 * RÔLE : Composants de rendu (recherche, fiche, aperçu, guidage, arrivée)
 * ====================================================================
 **/

import { CONFIG } from '../config.js';
import { iconForStep } from '../stepGrouper.js';

// ===================================
// INDICATEURS ET MESSAGES
// ===================================

export function showLoadingIndicator() {
    document.getElementById('loading-overlay').hidden = false;
}

export function hideLoadingIndicator() {
    document.getElementById('loading-overlay').hidden = true;
}

export function showDataError(message, onRetry) {
    const banner = document.getElementById('data-error');
    document.getElementById('data-error-text').textContent = message;
    document.getElementById('btn-retry-load').onclick = () => onRetry();
    banner.hidden = false;
}

export function hideDataError() {
    document.getElementById('data-error').hidden = true;
}

let messageTimer = null;
export function showMessage(text) {
    const box = document.getElementById('app-message');
    box.textContent = text;
    box.hidden = false;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => (box.hidden = true), 6000);
}

export function showToast(text, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = text;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('visible'));
    setTimeout(() => {
        toast.classList.remove('visible');
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

// ===================================
// ÉCRANS (bascule entre les .screen)
// ===================================

const SCREENS = ['home', 'place', 'origin', 'preview', 'guide', 'arrived'];

export function showScreen(name) {
    if (!SCREENS.includes(name)) return;
    document.querySelectorAll('.screen').forEach(el => {
        el.hidden = el.getAttribute('data-screen') !== name;
    });
}

// ===================================
// STATUT HORS LIGNE
// ===================================

export function setOfflineStatus({ mode, text, actionLabel = '', onAction = null }) {
    const banner = document.getElementById('offline-status');
    const icon = document.getElementById('offline-status-icon');
    const textEl = document.getElementById('offline-status-text');
    const actionBtn = document.getElementById('offline-status-action');

    banner.classList.remove('is-loading', 'is-ready', 'is-error');
    if (mode === 'hidden') {
        banner.hidden = true;
        return;
    }
    banner.hidden = false;
    banner.classList.add(`is-${mode}`);
    textEl.textContent = text;
    void icon;
    if (actionLabel && onAction) {
        actionBtn.hidden = false;
        actionBtn.textContent = actionLabel;
        actionBtn.onclick = onAction;
    } else {
        actionBtn.hidden = true;
        actionBtn.onclick = null;
    }
}

// ===================================
// SÉLECTEUR D'ÉTAGES
// ===================================

export function renderFloorMenu(floors, current, onPick) {
    const menu = document.getElementById('floor-menu');
    const picker = document.getElementById('btn-floor-picker');
    menu.innerHTML = '';
    document.getElementById('floor-current').textContent = current;

    // Ordre descendant (comme un ascenseur réel)
    const sorted = [...floors].sort((a, b) => Number(b) - Number(a));
    sorted.forEach(floor => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'floor-item' + (String(floor) === String(current) ? ' is-active' : '');
        btn.setAttribute('role', 'menuitemradio');
        btn.setAttribute('aria-checked', String(floor) === String(current) ? 'true' : 'false');
        btn.innerHTML = `<span>Niveau ${floor}</span><span class="dot" aria-hidden="true"></span>`;
        btn.addEventListener('click', () => {
            onPick(floor);
            menu.hidden = true;
            picker.setAttribute('aria-expanded', 'false');
        });
        menu.appendChild(btn);
    });
}

export function toggleFloorMenu(visible) {
    const menu = document.getElementById('floor-menu');
    const picker = document.getElementById('btn-floor-picker');
    const willShow = visible === undefined ? menu.hidden : visible;
    menu.hidden = !willShow;
    picker.setAttribute('aria-expanded', willShow ? 'true' : 'false');
}

export function updateFloorChip(floor) {
    document.getElementById('floor-current').textContent = floor;
    document.querySelectorAll('.floor-item').forEach(el => {
        const isActive = el.textContent.includes(`Niveau ${floor}`);
        el.classList.toggle('is-active', isActive);
        el.setAttribute('aria-checked', isActive ? 'true' : 'false');
    });
}

export function updateBuildingPill(building) {
    const pill = document.getElementById('building-pill');
    const name = document.getElementById('building-name');
    if (building && building.name) {
        pill.hidden = false;
        name.textContent = building.name;
    } else {
        pill.hidden = true;
    }
}

// ===================================
// RÉSULTATS DE RECHERCHE
// ===================================

export function renderResults(container, nodesData, { onPick, emptyHint = null } = {}) {
    container.innerHTML = '';
    if (nodesData.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'results-empty';
        empty.innerHTML = `
            <i class="fa-regular fa-face-frown" aria-hidden="true"></i>
            <strong>Aucun résultat</strong>
            ${emptyHint ? `<small>${emptyHint}</small>` : ''}
        `;
        container.appendChild(empty);
        return;
    }
    nodesData.forEach(data => {
        container.appendChild(renderResultItem(data, onPick));
    });
}

function renderResultItem(data, onPick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'result-item';
    btn.setAttribute('role', 'option');

    const iconWrap = document.createElement('span');
    iconWrap.className = 'result-icon';
    let iconClass = 'fa-door-closed';
    if (data.type === 'wc') { iconClass = 'fa-restroom'; iconWrap.classList.add('is-wc'); }
    else if (data.featured) { iconClass = 'fa-star'; iconWrap.classList.add('is-featured'); }
    else if (data.type === 'ascenseur') iconClass = 'fa-elevator';
    else if (data.type === 'escalier') iconClass = 'fa-stairs';
    else if (/sortie/i.test(data.name || '')) { iconClass = 'fa-door-open'; iconWrap.classList.add('is-entrance'); }
    iconWrap.innerHTML = `<i class="fa-solid ${iconClass}" aria-hidden="true"></i>`;

    const body = document.createElement('span');
    body.className = 'result-body';
    body.innerHTML = `
        <span class="result-name"></span>
        <span class="result-meta"></span>
    `;
    body.querySelector('.result-name').textContent = data.name || '(sans nom)';
    body.querySelector('.result-meta').textContent = describeNode(data);

    const chev = document.createElement('span');
    chev.className = 'result-chev';
    chev.innerHTML = '<i class="fa-solid fa-chevron-right" aria-hidden="true"></i>';

    btn.appendChild(iconWrap);
    btn.appendChild(body);
    btn.appendChild(chev);

    btn.addEventListener('click', () => onPick(data));
    return btn;
}

function describeNode(data) {
    const parts = [];
    if (data.type === 'wc') parts.push('Toilettes');
    else if (data.type === 'salle') parts.push('Salle');
    else if (data.type === 'ascenseur') parts.push('Ascenseur');
    else if (data.type === 'escalier') parts.push('Escalier');
    if (data.floor !== undefined && data.floor !== '') parts.push(`Niveau ${data.floor}`);
    if (data.featured) {
        const cat = CONFIG.PLACE_CATEGORIES.find(c => c.id === data.category);
        if (cat) parts.push(cat.label);
    }
    return parts.join(' · ');
}

// ===================================
// FICHE D'UN LIEU
// ===================================

export function renderPlaceCard(node, { onClose, onGo }) {
    const name = document.getElementById('place-name');
    const sub = document.getElementById('place-sub');
    const meta = document.getElementById('place-meta');
    const btnGo = document.getElementById('btn-go');
    const btnClose = document.getElementById('place-close');

    name.textContent = node.name || '(sans nom)';

    const typeLabel = ({
        salle: 'Salle',
        wc: 'Toilettes',
        ascenseur: 'Ascenseur',
        escalier: 'Escalier',
        couloir: 'Repère'
    })[node.type] || 'Lieu';
    sub.textContent = `${typeLabel} · Niveau ${node.floor}`;

    const items = [];
    if (node.featured) {
        const cat = CONFIG.PLACE_CATEGORIES.find(c => c.id === node.category);
        if (cat) items.push(['Catégorie', cat.label]);
    }
    if (Array.isArray(node.keywords) && node.keywords.length) {
        items.push(['Mots-clés', node.keywords.join(', ')]);
    }

    meta.innerHTML = '';
    items.forEach(([k, v]) => {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        meta.appendChild(dt);
        meta.appendChild(dd);
    });

    btnClose.onclick = onClose;
    btnGo.onclick = onGo;
}

// ===================================
// APERÇU DE L'ITINÉRAIRE
// ===================================

export function renderPreview({ origin, destination, groupedSteps, warning, noStairs }, { onBack, onStart, onToggleNoStairs }) {
    document.getElementById('preview-from').textContent = origin ? origin.name : '—';
    document.getElementById('preview-to').textContent = destination ? destination.name : '—';

    const stats = document.getElementById('preview-stats');
    stats.innerHTML = '';
    if (groupedSteps && groupedSteps.length) {
        const rooms = groupedSteps.filter(s => s.kind === 'walk').length + 1;
        const floors = new Set(groupedSteps.map(s => s.toFloor || (s.node && s.node.userData ? s.node.userData.floor : null)).filter(Boolean));
        stats.appendChild(chip('fa-shoe-prints', `${groupedSteps.length} étapes`));
        if (floors.size > 1) {
            stats.appendChild(chip('fa-layer-group', `${floors.size} niveaux`));
        }
        const hasElevator = groupedSteps.some(s => s.kind === 'elevator');
        const hasStairs = groupedSteps.some(s => s.kind === 'stairs');
        if (hasStairs) stats.appendChild(chip('fa-stairs', 'Escaliers'));
        else if (hasElevator) stats.appendChild(chip('fa-elevator', 'Ascenseur'));
        void rooms;
    }

    const toggle = document.getElementById('pref-no-stairs');
    toggle.checked = !!noStairs;
    toggle.onchange = () => onToggleNoStairs(toggle.checked);

    const stepsBox = document.getElementById('preview-steps');
    stepsBox.innerHTML = '';
    if (groupedSteps) {
        groupedSteps.forEach((step, i) => {
            const row = document.createElement('div');
            row.className = 'preview-step';
            row.innerHTML = `
                <span class="step-num">${i + 1}</span>
                <span>${step.detail || step.title}</span>
            `;
            stepsBox.appendChild(row);
        });
    }

    const err = document.getElementById('preview-error');
    const btnStart = document.getElementById('btn-start');
    if (warning) {
        err.hidden = false;
        err.innerHTML = warning;
        btnStart.disabled = true;
    } else {
        err.hidden = true;
        btnStart.disabled = false;
    }

    document.getElementById('preview-back').onclick = onBack;
    btnStart.onclick = onStart;
}

function chip(iconClass, label) {
    const el = document.createElement('span');
    el.className = 'stat-chip';
    el.innerHTML = `<i class="fa-solid ${iconClass}" aria-hidden="true"></i><span></span>`;
    el.querySelector('span').textContent = label;
    return el;
}

// ===================================
// GUIDAGE
// ===================================

export function renderGuide(step, index, total, { onPrev, onNext, onOverview, onLost, onArrived, onFloorAck, floorAckLabel }) {
    document.getElementById('guide-progress').textContent = `Étape ${index + 1} sur ${total}`;
    document.getElementById('guide-title').textContent = step.title;
    document.getElementById('guide-detail').textContent = step.detail || '';
    const iconEl = document.getElementById('guide-icon');
    iconEl.innerHTML = `<i class="fa-solid ${iconForStep(step)}" aria-hidden="true"></i>`;

    const btnPrev = document.getElementById('btn-prev');
    const btnNext = document.getElementById('btn-next');
    const btnArrived = document.getElementById('btn-arrived');
    btnPrev.disabled = index <= 0;
    btnPrev.onclick = onPrev;
    btnNext.onclick = onNext;
    btnArrived.onclick = onArrived;

    const isArrival = step.kind === 'arrive' || index === total - 1;
    btnNext.hidden = isArrival;
    btnArrived.hidden = !isArrival;

    document.getElementById('btn-overview').onclick = onOverview;
    document.getElementById('btn-lost').onclick = onLost;

    const ctx = document.getElementById('guide-context');
    if ((step.kind === 'elevator' || step.kind === 'stairs') && step.toFloor) {
        ctx.hidden = false;
        document.getElementById('floor-ack-label').textContent = floorAckLabel || `Je suis au niveau ${step.toFloor}`;
        document.getElementById('btn-floor-ack').onclick = onFloorAck;
    } else {
        ctx.hidden = true;
    }
}

// ===================================
// ARRIVÉE
// ===================================

export function renderArrived(node, { onEnd }) {
    document.getElementById('arrived-name').textContent = node ? node.name : '—';
    document.getElementById('btn-end').onclick = onEnd;
}

// ===================================
// BANNIÈRE DE REPRISE
// ===================================

export function showResumeBanner({ text, onResume, onEnd }) {
    const banner = document.getElementById('resume-banner');
    document.getElementById('resume-text').textContent = text;
    document.getElementById('btn-resume').onclick = onResume;
    document.getElementById('btn-end-resume').onclick = onEnd;
    banner.hidden = false;
}

export function hideResumeBanner() {
    document.getElementById('resume-banner').hidden = true;
}
