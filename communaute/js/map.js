/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : map.js
 * RÔLE : Moteur cartographique et affichage contextuel de l'itinéraire
 * ====================================================================
 * * DESCRIPTION :
 * Utilise la boîte à outils `shared` pour créer la carte, mais y 
 * applique une logique d'affichage "utilisateur final". Le graphe 
 * complet est masqué par défaut, seuls les résultats et itinéraires 
 * sont dévoilés dynamiquement.
 * * FONCTIONS PRINCIPALES :
 * - setFloor(floorId) : Met à jour le `state` et délègue l'affichage.
 * - filterMapElements(floorId) : Affiche UNIQUEMENT les nœuds cibles
 * ou les chemins appartenant à l'itinéraire calculé (tracé orange).
 * * FLUX DE DONNÉES / TRAVAIL :
 * Rendu piloté par les événements utilisateur dans main.js et le state.
 * ====================================================================
 */

import { CONFIG } from './config.js';
import { state } from './state.js';
import { createMapInstance, createOverlays, updateFloorOverlays } from '../../shared/js/map.js';

// Initialisation via la boîte à outils partagée
export const map = createMapInstance(CONFIG.MAP_OPTS, CONFIG.MAP_BOUNDS, CONFIG.UQAC_COORDS);
const allOverlays = createOverlays(CONFIG.PLANS);

// On affiche le 1er étage dès le chargement de la page
setFloor("0");

// Fonctions de changement d'étage
export function setFloor(floorId) {
    state.currentFloor = floorId;
    updateFloorOverlays(map, allOverlays, CONFIG.PLANS, floorId);
}

// Index par étage et couches actuellement affichées : le filtrage ne parcourt
// plus tout le state à chaque changement d'étage ou d'étape de guidage.
let nodesByFloor = null;
let pathsByFloor = null;
const displayedNodes = new Set();
const displayedPaths = new Set();

// Reconstruit les index après un (re)chargement du graphe
export function rebuildFloorIndexes() {
    const nodeById = new Map();
    nodesByFloor = new Map();
    pathsByFloor = new Map();

    for (const node of state.nodes) {
        nodeById.set(node.userData.id, node);
        const floor = String(node.userData.floor);
        if (!nodesByFloor.has(floor)) nodesByFloor.set(floor, []);
        nodesByFloor.get(floor).push(node);
    }

    for (const path of state.paths) {
        const floors = new Set();
        const a = nodeById.get(path.userData.startNode);
        const b = nodeById.get(path.userData.endNode);
        if (a) floors.add(String(a.userData.floor));
        if (b) floors.add(String(b.userData.floor));
        for (const floor of floors) {
            if (!pathsByFloor.has(floor)) pathsByFloor.set(floor, []);
            pathsByFloor.get(floor).push(path);
        }
    }

    displayedNodes.clear();
    displayedPaths.clear();
}

// Fonction de filtrage (Spécifique Communauté)
export function filterMapElements(floorId) {
    const key = String(floorId);

    // --- Nœuds ---
    // Avec index : on ne parcourt que les nœuds de l'étage demandé, puis on
    // retire les couches affichées qui ne sont plus dans la cible.
    const nodeCandidates = nodesByFloor ? (nodesByFloor.get(key) || []) : state.nodes;
    const routeNodeIds = new Set(state.activeRouteNodes);
    const targetNodes = new Set();

    for (const node of nodeCandidates) {
        if (nodesByFloor && String(node.userData.floor) !== key) continue;
        const wanted = state.targetNode === node || state.startNode === node ||
            state.endNode === node || routeNodeIds.has(node.userData.id);
        if (wanted) targetNodes.add(node);
    }

    for (const node of displayedNodes) {
        if (!targetNodes.has(node)) map.removeLayer(node);
    }
    for (const node of targetNodes) {
        if (!map.hasLayer(node)) node.addTo(map);
    }
    displayedNodes.clear();
    for (const node of targetNodes) displayedNodes.add(node);

    // --- Chemins (tracé du GPS) ---
    const activePaths = new Set(state.activeRoutePaths);
    const pathCandidates = pathsByFloor ? (pathsByFloor.get(key) || []) : state.paths;
    const targetPaths = new Set();

    for (const path of pathCandidates) {
        if (!activePaths.has(path)) continue;
        targetPaths.add(path);
        if (!map.hasLayer(path)) path.addTo(map);
        // On stylise le chemin actif
        path.setStyle({ color: '#ff6b00', weight: 6, opacity: 1, dashArray: null });
        path.bringToFront();
    }

    for (const path of displayedPaths) {
        if (!targetPaths.has(path)) map.removeLayer(path);
    }
    displayedPaths.clear();
    for (const path of targetPaths) displayedPaths.add(path);
}
