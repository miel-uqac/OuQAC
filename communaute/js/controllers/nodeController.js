/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : nodeController.js (Controllers)
 * RÔLE : Construction des marqueurs Leaflet à partir du graphe
 * ====================================================================
 * Dans la refonte feat/PWA, les salles et toilettes sont rendues
 * interactives (cliquables) pour qu'un tap sur un local sur la carte
 * ouvre sa fiche, comme un tap sur un résultat de recherche. Les nœuds
 * techniques (couloirs, escaliers, ascenseurs, sorties) restent non
 * interactifs : ils ne sont visibles que si on les ajoute au tracé.
 *
 * Les marqueurs ne sont pas ajoutés à la carte ici : c'est map.js
 * (filterMapElements) qui décide de ce qu'on affiche selon le contexte.
 **/

import { CONFIG } from '../config.js';
import { state } from '../state.js';

const INTERACTIVE_TYPES = new Set(['salle', 'wc']);

function pinHtml({ type, isTarget, isStart, isEnd }) {
    const classes = ['room-pin'];
    if (isTarget) classes.push('is-target');
    if (isStart) classes.push('is-origin');
    if (isEnd) classes.push('is-endpoint');
    const color = CONFIG.TYPE_COLORS[type] || '#5a6472';
    const style = isTarget || isStart || isEnd ? '' : `background:${color};`;
    return `<span class="${classes.join(' ')}" style="${style}"></span>`;
}

export function renderNode(nodeData) {
    const isInteractive = INTERACTIVE_TYPES.has(nodeData.type) || nodeData.featured === true;

    const icon = L.divIcon({
        className: 'room-marker',
        html: pinHtml({ type: nodeData.type, isTarget: false, isStart: false, isEnd: false }),
        iconSize: [24, 24],
        iconAnchor: [12, 12]
    });

    const marker = L.marker([nodeData.lat, nodeData.lng], {
        icon,
        interactive: isInteractive,
        keyboard: false,
        riseOnHover: true,
        bubblingMouseEvents: false,
        alt: nodeData.name || nodeData.type
    });

    marker.userData = nodeData;
    state.nodes.push(marker);
}

export function refreshMarkerAppearance(marker) {
    const data = marker.userData;
    if (!data) return;
    const html = pinHtml({
        type: data.type,
        isTarget: state.targetNode === marker,
        isStart: state.startNode === marker,
        isEnd: state.endNode === marker
    });
    const icon = L.divIcon({
        className: 'room-marker',
        html,
        iconSize: state.targetNode === marker ? [36, 36] : [24, 24],
        iconAnchor: state.targetNode === marker ? [18, 18] : [12, 12]
    });
    marker.setIcon(icon);
}
