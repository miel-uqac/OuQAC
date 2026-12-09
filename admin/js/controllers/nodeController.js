/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Admin
 * FICHIER : nodeController.js (Controllers)
 * RÔLE : Contrôleur de la logique métier des Nœuds (Points sur la carte)
 * ====================================================================
 * * DESCRIPTION :
 * Ce fichier centralise toute la gestion du cycle de vie des nœuds (création, 
 * édition, déplacement, suppression). Il fait le pont entre les objets 
 * graphiques (Markers Leaflet) et les données métiers (userData).
 * * FONCTIONS PRINCIPALES :
 * - createNode(lat, lng, existingData) : Génère un Marker Leaflet personnalisé 
 * (une étiquette avec le numéro pour les salles, un cercle HTML coloré pour les
 * autres types). Assigne les données,
 * attache les écouteurs d'événements (clic, drag & drop) et l'ajoute au state.
 * - handleNodeClick(node) : Route l'action selon le mode actif. Si on est en mode 
 * 'node', il sélectionne le nœud. Si on est en mode 'path', il l'utilise pour 
 * dessiner un chemin.
 * - selectNode(node) & refreshNodeStyle(node, isSelected) : Gèrent la mise en 
 * surbrillance visuelle (bordure blanche) et détectent automatiquement si le 
 * nœud relie un autre étage pour afficher un point blanc central (escalier/ascenseur).
 * - updateCurrentNode() & updateNodePositionFromInput() : Récupèrent les valeurs 
 * tapées dans l'UI par l'utilisateur pour mettre à jour le nœud en temps réel 
 * (nom, type, coordonnées manuelles).
 * - deleteCurrentNode() : Supprime le nœud sélectionné de la carte et du state, 
 * mais supprime également en cascade tous les chemins (paths) qui lui étaient attachés.
 * * FLUX DE DONNÉES / TRAVAIL :
 * 1. Déclenchement : Une interaction utilisateur (clic sur la carte, déplacement 
 * d'un point, ou saisie dans un formulaire UI) appelle une de ces fonctions.
 * 2. Traitement : Le contrôleur met à jour l'objet Leaflet et ses données (userData).
 * 3. Répercussion : Lors d'un déplacement ou d'une suppression, il fait appel 
 * à PathCtrl pour mettre à jour les lignes qui sont attachées au nœud.
 * 4. Rendu & Sauvegarde : Il ordonne à ui.js de rafraîchir les formulaires et listes, 
 * puis déclenche systématiquement IOCtrl.saveToLocalStorage() pour la persistance.
 **/

import { map } from '../map.js';
import { state, removeNodeFromState, removePathFromState } from '../state.js';
import { CONFIG } from '../config.js';
import * as UI from '../views/ui.js';
import * as PathCtrl from './pathController.js';
import * as IOCtrl from './ioController.js';

// ==========================================
// GESTION DES NOEUDS
// ==========================================

export function createNode(lat, lng, existingData = null) {
    const id = existingData ? existingData.id : "node_" + Date.now();
    const type = existingData ? existingData.type : "salle";
    const floor = existingData ? existingData.floor : state.currentFloor;
    const name = existingData ? existingData.name : "";

    const userData = { id, name, type, floor };

    // On crée un Marker standard avec notre icon (étiquette pour les salles, cercle sinon)
    const marker = L.marker([lat, lng], {
        icon: buildNodeIcon(userData),
        draggable: true
    }).addTo(map);
    marker._isRoomIcon = type === 'salle';

    // Stockage des données personnalisées dans l'objet marker
    marker.userData = userData;

    // --- Events ---
    // Clic sur le marker pour l'éditer / Pour créer un chemin
    marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        // On choisi quelle action de séléction faire
        handleNodeClick(marker);
    });

    // Mise à jour dynamique des chemins connectés
    marker.on('drag', () => {
        PathCtrl.updatePathsAttachedToNode(marker);
    });

    // Drag & Drop
    marker.on('dragend', () => {
        // Lancer les actions de séléctions quand on drag
        handleNodeClick(marker);
        // Mettre à jour les informations dynamiquement
        UI.fillNodeForm(marker);
        IOCtrl.saveToLocalStorage();
    });

    state.nodes.push(marker);

    // Si c'est une création manuelle (pas un import), on le sélectionne
    if (!existingData) {
        selectNode(marker);
        IOCtrl.saveToLocalStorage();
    }
    return marker;
}

// Texte affiché sur l'étiquette d'une salle ("?" tant qu'elle n'a pas de nom)
function getRoomLabel(data) {
    return (data.name || '').trim() || '?';
}

function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

// Les salles affichent leur numéro ; les autres types gardent un cercle.
// Dans les deux cas, le premier <div> de l'icône porte la couleur et la bordure,
// ce sur quoi refreshNodeStyle() et pathController.js s'appuient.
function buildNodeIcon(data) {
    const color = CONFIG.TYPE_COLORS[data.type] || "#000";
    if (data.type === 'salle') {
        return L.divIcon({
            className: 'room-label-icon',
            html: `<div class="room-label" style="background-color: ${color}; border: 2px solid black;">${escapeHtml(getRoomLabel(data))}</div>`,
            iconSize: null // dimensionnée par le CSS, centrée via translate(-50%, -50%)
        });
    }
    return L.divIcon({
        className: 'custom-node-icon',
        html: `<div style="background-color: ${color}; width: 12px; height: 12px; border: 2px solid black; border-radius: 50%; display: flex; align-items: center; justify-content: center;"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8]
    });
}

export function handleNodeClick(node) {
    // On test dans quel mode on est :
    // node -> édition du marker
    // path -> création du chemin
    if (state.currentMode === 'node') {
        selectNode(node);
    } else if (state.currentMode === 'path') {
        PathCtrl.handleNodeClickForPath(node);
    }
}

export function selectNode(node) {
    // 1. Réinitialiser le style de tous les autres nœuds
    state.nodes.forEach(n => refreshNodeStyle(n, false));
    
    // 2. Appliquer le contour blanc au nœud sélectionné
    state.selectedNode = node;
    refreshNodeStyle(node, true);
    
    // Remplissage du formulaire latéral
    UI.fillNodeForm(node);
}

export function refreshNodeStyle(node, isSelected) {
    const color = CONFIG.TYPE_COLORS[node.userData.type] || "#000";
    const isRoom = node.userData.type === 'salle';

    // Si le type passe de/vers "salle", la forme change : on reconstruit l'icône
    if (node._isRoomIcon !== isRoom) {
        node.setIcon(buildNodeIcon(node.userData));
        node._isRoomIcon = isRoom;
    }

    const div = node.getElement()?.querySelector('div');
    if (div) {
        div.style.backgroundColor = color;
        div.style.border = isSelected ? "3px solid white" : "2px solid black";
        if (isSelected) div.style.boxShadow = "0 0 5px rgba(0,0,0,0.5)";
        else div.style.boxShadow = isRoom ? "0 1px 3px rgba(0,0,0,0.35)" : "none";

        // Salle : on met à jour le numéro affiché (le nom peut changer en direct)
        if (isRoom) {
            div.textContent = getRoomLabel(node.userData);
            return;
        }

        // Vérification des chemins inter-étages ---
        const hasInterfloor = state.paths.some(p => {
            if (p.userData.startId !== node.userData.id && p.userData.endId !== node.userData.id) return false;
            const nA = state.nodes.find(n => n.userData.id === p.userData.startId);
            const nB = state.nodes.find(n => n.userData.id === p.userData.endId);
            return nA && nB && nA.userData.floor !== nB.userData.floor;
        });

        // Ajoute un point blanc à l'intérieur pour indiquer la connexion
        if (hasInterfloor) {
            div.innerHTML = `<div style="background-color: white; width: 4px; height: 4px; border-radius: 50%;"></div>`;
        } else {
            div.innerHTML = '';
        }
    }
}

// Sauvegarde automatique des modifications
export function updateCurrentNode() {
    if (state.selectedNode) {
        // 1. Mise à jour des données du Marker
        state.selectedNode.userData.name = document.getElementById('node-name').value;
        state.selectedNode.userData.type = document.getElementById('node-type').value;
        
        // 2. Mise à jour visuelle (Couleur sur la map)
        refreshNodeStyle(state.selectedNode, true);
        
        // 3. Mise à jour de la liste dans la sidebar (pour voir le nom changer en direct)
        UI.updateRoomList();
        IOCtrl.saveToLocalStorage();
    }
}

// Déplacement manuel via l'input coordonnée
export function updateNodePositionFromInput() {
    if (!state.selectedNode) return;
    
    const coordsStr = document.getElementById('node-coords').value;
    const parts = coordsStr.split(',');
    
    if (parts.length === 2) {
        const lat = parseFloat(parts[0].trim());
        const lng = parseFloat(parts[1].trim());
        
        // On vérifie que les coordonnées saisies sont bien des nombres valides
        if (!isNaN(lat) && !isNaN(lng)) {
            const newLatLng = new L.LatLng(lat, lng);
            
            // On déplace le nœud
            state.selectedNode.setLatLng(newLatLng);
            
            // On met à jour les chemins qui y sont attachés
            PathCtrl.updatePathsAttachedToNode(state.selectedNode);
            IOCtrl.saveToLocalStorage();
        }
    }
}

// Suppression du noeud sélectionné et de ses chemins associés
export function deleteCurrentNode() {
    if (state.selectedNode) {
        const nodeId = state.selectedNode.userData.id;

        // Trouver tous les chemins connectés à ce nœud
        const pathsToDelete = state.paths.filter(path => 
            path.userData.startId === nodeId || path.userData.endId === nodeId
        );

        // Supprimer visuellement et du state chaque chemin trouvé
        pathsToDelete.forEach(path => {
            map.removeLayer(path);
            removePathFromState(path);
        });

        // Supprimer le nœud
        map.removeLayer(state.selectedNode);
        removeNodeFromState(state.selectedNode);
        
        // Nettoyage de l'UI et du State
        state.selectedNode = null;

        UI.clearNodeForm();
        UI.updateRoomList();
        IOCtrl.saveToLocalStorage();
    }
}