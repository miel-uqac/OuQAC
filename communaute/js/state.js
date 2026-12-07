/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : state.js
 * RÔLE : Gestionnaire d'État central
 * ====================================================================
 **/

export const state = {
    // Données du graphe
    nodes: [],
    paths: [],
    dataReady: false,

    // Étage visible
    currentFloor: '0',

    // Écran actif (voir les .screen dans index.html)
    screen: 'home',

    // Lieu visé (fiche)
    targetNode: null,

    // Itinéraire préparé / actif
    startNode: null,
    endNode: null,
    activeRouteNodes: [], // ids
    activeRoutePaths: [], // polylines

    // Résultat du routeController (nodes/paths bruts)
    activeRoute: null,

    // Étapes groupées pour le guidage et l'aperçu
    groupedSteps: [],
    stepIndex: 0,

    // Préférences utilisateur
    routePrefPmr: false,            // ancien nom gardé pour compat (mapped sur noStairs)
    routePrefEnvironment: 'indoor',
    noStairs: false
};
