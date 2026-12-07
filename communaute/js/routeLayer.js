/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : routeLayer.js
 * RÔLE : Dessin du trajet, de la progression et des repères sur la carte
 * ====================================================================
 * DESCRIPTION :
 * - Segments : confirmé (vert, trait plein épais), actif (orange, trait plein
 *   très épais cerné de blanc), restant (orange, pointillé fin). L'aperçu
 *   (aucune étape validée) est un trait orange plein. La différence de trait
 *   garde la lecture possible sans les couleurs.
 * - Seuls les segments du niveau affiché sont tracés. Les points techniques
 *   intermédiaires ne sont jamais dessinés, mais toute la géométrie du
 *   trajet reste dans route.paths.
 * - Repères : départ, arrivée, escaliers / ascenseurs réellement empruntés
 *   (pictogramme), étape active (anneau + "Étape n sur N").
 * - Une couche de sélection montre la salle visée et le départ choisi.
 **/

import { map } from './map.js';
import { state } from './state.js';
import { getSegmentStates, getActiveAnchorIndex } from './progress.js';

const SELECTION_PANE_Z = 650;
const routeGroup = L.layerGroup();
const selectionGroup = L.layerGroup();

export function mountLayers() {
    if (!map.getPane('ouqacMarkers')) {
        map.createPane('ouqacMarkers').style.zIndex = String(SELECTION_PANE_Z);
    }
    routeGroup.addTo(map);
    selectionGroup.addTo(map);
}

function nodeAt(id) {
    return state.nodes.find(n => n.userData.id === id) || null;
}

function icon(html, className, size = 34) {
    return L.divIcon({ className: `ouqac-icon ${className}`, html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
}

function marker(latlng, markerIcon, label) {
    return L.marker(latlng, {
        icon: markerIcon, pane: 'ouqacMarkers', interactive: false, keyboard: false,
        title: label, alt: label
    });
}

const SEGMENT_STYLES = {
    done: { color: '#2f8a3f', weight: 7, opacity: 0.95, dashArray: null },
    active: { color: '#f4792b', weight: 9, opacity: 1, dashArray: null },
    todo: { color: '#f4792b', weight: 4, opacity: 0.85, dashArray: '2 9' },
    preview: { color: '#f4792b', weight: 6, opacity: 0.95, dashArray: null }
};

function segmentLatLngs(path, from, to) {
    // Un segment relie nodes[i] à nodes[i+1] ; on suit ce sens, quelle que soit l'orientation stockée du chemin
    const points = path.getLatLngs();
    if (points.length < 2) return [from.getLatLng(), to.getLatLng()];
    return points;
}

// Niveaux traversés par le trajet, dans l'ordre
export function routeFloors(route) {
    const floors = [];
    route.nodes.forEach(id => {
        const node = nodeAt(id);
        const floor = node ? String(node.userData.floor) : null;
        if (floor && !floors.includes(floor)) floors.push(floor);
    });
    return floors;
}

// Points d'un trajet pour le cadrer : tous, ou seulement ceux du niveau demandé
export function routeLatLngs(route, floor = null) {
    return route.nodes
        .map(nodeAt)
        .filter(node => node && (floor === null || String(node.userData.floor) === String(floor)))
        .map(node => node.getLatLng());
}

/**
 * Redessine le trajet pour le niveau affiché.
 * steps : consignes groupées ; stepIndex : null en aperçu.
 */
export function drawRoute({ route, steps, stepIndex, floor }) {
    routeGroup.clearLayers();
    if (!route) return;
    const nodes = route.nodes.map(nodeAt);
    const states = stepIndex === null || stepIndex === undefined
        ? new Array(route.paths.length).fill('preview')
        : getSegmentStates(steps, stepIndex, route.paths.length);

    // Dessous : les restants, puis les confirmés, puis l'actif au-dessus
    const order = ['todo', 'preview', 'done', 'active'];
    order.forEach(kind => {
        route.paths.forEach((path, i) => {
            if (states[i] !== kind) return;
            const from = nodes[i];
            const to = nodes[i + 1];
            if (!from || !to) return;
            if (String(from.userData.floor) !== String(floor) || String(to.userData.floor) !== String(floor)) return;
            const points = segmentLatLngs(path, from, to);
            if (kind === 'active' || kind === 'done') {
                L.polyline(points, { color: '#ffffff', weight: SEGMENT_STYLES[kind].weight + 4, opacity: 0.9, interactive: false, lineCap: 'round' }).addTo(routeGroup);
            }
            L.polyline(points, { ...SEGMENT_STYLES[kind], interactive: false, lineCap: 'round', lineJoin: 'round' }).addTo(routeGroup);
        });
    });

    const used = new Set();
    const place = (node, markerIcon, label) => {
        if (!node || String(node.userData.floor) !== String(floor)) return;
        const key = node.userData.id;
        if (used.has(key)) return;
        used.add(key);
        marker(node.getLatLng(), markerIcon, label).addTo(routeGroup);
    };

    // Départ et arrivée en premier : ils gardent la place en cas de recouvrement
    place(nodes[0], icon('<i class="fa-solid fa-circle-dot"></i>', 'pin-start', 34), 'Départ');
    place(nodes[nodes.length - 1], icon('<i class="fa-solid fa-flag-checkered"></i>', 'pin-end', 38), 'Arrivée');

    // Escaliers et ascenseurs réellement empruntés
    for (let i = 0; i < nodes.length - 1; i++) {
        const a = nodes[i];
        const b = nodes[i + 1];
        if (!a || !b || String(a.userData.floor) === String(b.userData.floor)) continue;
        const lift = a.userData.type === 'ascenseur' || b.userData.type === 'ascenseur';
        const glyph = lift ? 'fa-elevator' : 'fa-stairs';
        const label = lift ? 'Ascenseur' : 'Escaliers';
        place(a, icon(`<i class="fa-solid ${glyph}"></i><b>${b.userData.floor}</b>`, 'pin-transport', 36), `${label} vers le niveau ${b.userData.floor}`);
        place(b, icon(`<i class="fa-solid ${glyph}"></i><b>${a.userData.floor}</b>`, 'pin-transport', 36), `${label} depuis le niveau ${a.userData.floor}`);
    }

    // Étape active : anneau + compteur
    if (stepIndex !== null && stepIndex !== undefined && steps[stepIndex]) {
        const anchor = nodes[Math.min(getActiveAnchorIndex(steps, stepIndex), nodes.length - 1)];
        if (anchor && String(anchor.userData.floor) === String(floor)) {
            const chip = `Étape ${stepIndex + 1} sur ${steps.length}`;
            L.marker(anchor.getLatLng(), {
                icon: L.divIcon({
                    className: 'ouqac-icon pin-active',
                    html: `<span class="active-ring"></span><span class="step-chip">${chip}</span>`,
                    iconSize: [44, 44], iconAnchor: [22, 22]
                }),
                pane: 'ouqacMarkers', interactive: false, keyboard: false, alt: chip, title: chip, zIndexOffset: 500
            }).addTo(routeGroup);
        }
    }
}

export function clearRoute() {
    routeGroup.clearLayers();
}

/**
 * Dernier repère confirmé ("Je me suis perdu") : toujours présenté comme un
 * repère validé par l'utilisateur, jamais comme une position GPS.
 */
export function drawLandmark(node) {
    if (!node) return;
    const label = 'Dernier repère confirmé';
    L.marker(node.getLatLng(), {
        icon: icon('<i class="fa-solid fa-location-pin"></i>', 'pin-landmark', 40),
        pane: 'ouqacMarkers', interactive: false, keyboard: false, alt: label, title: label, zIndexOffset: 800
    }).addTo(routeGroup);
}

// Sélection : salle visée (orange, pulsante) et départ choisi (bleu)
export function drawSelection({ target, origin, floor }) {
    selectionGroup.clearLayers();
    const show = (node, className, glyph, label, size) => {
        if (!node || String(node.userData.floor) !== String(floor)) return;
        marker(node.getLatLng(), icon(`<i class="fa-solid ${glyph}"></i>`, className, size), label).addTo(selectionGroup);
    };
    show(origin, 'pin-origin', 'fa-circle-dot', 'Départ choisi', 34);
    show(target, 'pin-target', 'fa-location-dot', 'Destination', 40);
}

export function clearSelection() {
    selectionGroup.clearLayers();
}
