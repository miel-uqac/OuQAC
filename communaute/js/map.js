/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : map.js
 * RÔLE : Carte Leaflet et filtrage contextuel des marqueurs
 * ====================================================================
 **/

import { CONFIG } from './config.js';
import { state } from './state.js';
import { refreshMarkerAppearance } from './controllers/nodeController.js';
import { createMapInstance, createOverlays, updateFloorOverlays } from '../../shared/js/map.js';

export const map = createMapInstance(CONFIG.MAP_OPTS, CONFIG.MAP_BOUNDS, CONFIG.UQAC_COORDS);
const allOverlays = createOverlays(CONFIG.PLANS);

setFloor('0');

export function setFloor(floorId) {
    state.currentFloor = floorId;
    updateFloorOverlays(map, allOverlays, CONFIG.PLANS, floorId);
}

export function filterMapElements(floorId = state.currentFloor) {
    const hasRoute = state.activeRouteNodes.length > 0;
    const screen = state.screen;

    state.nodes.forEach(node => {
        const data = node.userData;
        const isTarget = state.targetNode === node;
        const isStart = state.startNode === node;
        const isEnd = state.endNode === node;
        const inRoute = state.activeRouteNodes.includes(data.id);
        const isOnFloor = String(data.floor) === String(floorId);
        const isInteractive = node.options.interactive;

        let show = false;
        if (isTarget || isStart || isEnd) show = isOnFloor;
        else if (inRoute) show = isOnFloor;
        else if (!hasRoute && isInteractive && (screen === 'home' || screen === 'place' || screen === 'origin')) {
            // Toutes les salles et lieux courants de l'étage restent cliquables
            show = isOnFloor;
        }

        if (show) {
            if (!map.hasLayer(node)) node.addTo(map);
            refreshMarkerAppearance(node);
        } else if (map.hasLayer(node)) {
            map.removeLayer(node);
        }
    });

    // Chemins : uniquement ceux du tracé actif
    state.paths.forEach(path => {
        const inRoute = state.activeRoutePaths.includes(path);
        if (inRoute) {
            const startNode = state.nodes.find(n => n.userData.id === path.userData.startNode);
            const endNode = state.nodes.find(n => n.userData.id === path.userData.endNode);
            const startFloor = startNode ? String(startNode.userData.floor) : null;
            const endFloor = endNode ? String(endNode.userData.floor) : null;
            if (startFloor === String(floorId) || endFloor === String(floorId)) {
                if (!map.hasLayer(path)) path.addTo(map);
                path.setStyle({ color: '#f4792b', weight: 6, opacity: 0.95, dashArray: null });
                path.bringToFront();
            } else {
                map.removeLayer(path);
            }
        } else {
            map.removeLayer(path);
        }
    });
}

/**
 * Cadre un lieu au-dessus de la fiche basse pour que la vue utile soit
 * entièrement au-dessus du panneau. On fournit la hauteur visible de la fiche
 * (en pixels) ; la carte décale alors sa cible vers le haut de la moitié
 * de cette hauteur, convertie en latitude.
 */
export function flyToLatLng(latlng, { zoom = 20, sheetHeight = 0, duration = 0.8 } = {}) {
    if (!latlng) return;
    const targetZoom = Math.min(Math.max(zoom, map.getMinZoom() || 16), map.getMaxZoom() || 22);
    const pt = map.project(latlng, targetZoom);
    const mapHeight = map.getSize().y;
    const visibleCenter = (mapHeight - sheetHeight) / 2;
    const offsetY = (mapHeight / 2) - visibleCenter;
    pt.y += offsetY;
    const adjusted = map.unproject(pt, targetZoom);
    map.flyTo(adjusted, targetZoom, { duration });
}

export function buildingAt(latlng) {
    if (!latlng || !Array.isArray(CONFIG.PLANS)) return null;
    // On considère qu'on est "dans un pavillon" si le point est à l'intérieur du
    // polygone formé par topLeft, topRight et bottomLeft des plans. Utilisé pour
    // afficher "Pavillon Principal" quand l'utilisateur regarde ses salles.
    const found = CONFIG.PLANS.find(plan => {
        const [lat1, lng1] = plan.coords.topLeft;
        const [lat2, lng2] = plan.coords.topRight;
        const [lat3, lng3] = plan.coords.bottomLeft;
        const lat4 = lat2 + (lat3 - lat1);
        const lng4 = lng2 + (lng3 - lng1);
        const polygon = [[lat1, lng1], [lat2, lng2], [lat4, lng4], [lat3, lng3]];
        return pointInPolygon([latlng.lat, latlng.lng], polygon);
    });
    if (!found) return null;
    return {
        id: found.id.split('_')[0],
        name: found.name.replace(/\s*\(Nv .+\)$/i, '').trim()
    };
}

function pointInPolygon(point, polygon) {
    const [x, y] = point;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i];
        const [xj, yj] = polygon[j];
        const intersects = ((yi > y) !== (yj > y)) &&
            (x < (xj - xi) * (y - yi) / (yj - yi + 0.0000001) + xi);
        if (intersects) inside = !inside;
    }
    return inside;
}

export function floorsAvailable() {
    const floors = new Set(CONFIG.PLANS.map(p => String(p.floor)));
    return Array.from(floors).sort((a, b) => Number(a) - Number(b));
}
