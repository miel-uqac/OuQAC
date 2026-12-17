/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : main.js
 * RÔLE : Point d'entrée principal (Gestionnaire des interactions mobiles)
 * ====================================================================
 * * DESCRIPTION :
 * Contrairement à l'Admin, ce fichier agit comme le contrôleur principal 
 * d'une application "Mobile-First". Il orchestre les transitions entre 
 * les différents "écrans" (Overlays) qui se superposent à la carte, et gère 
 * l'expérience de navigation GPS étape par étape.
 * * FONCTIONS PRINCIPALES :
 * - Gestion des Overlays : Gère l'ouverture, la réduction (minimize) et la 
 * fermeture des panneaux "Recherche" et "Itinéraire". Il intègre une logique 
 * complexe pour gérer l'historique du navigateur (History API), permettant 
 * à l'utilisateur de fermer les panneaux avec le bouton physique "Retour" de 
 * son téléphone.
 * - Moteur de recherche local : Écoute les frappes dans la barre de recherche, 
 * filtre le `state.nodes` en direct (nom ou mots-clés, via `matchesSearch` de 
 * shared/js/places.js) et demande à `UI.renderSearchResults` d'afficher les résultats.
 * - Lieux courants : Une fois le graphe chargé, construit la liste à partir des 
 * nœuds marqués dans l'admin (`getCommonPlaces`) et la confie à `UI.renderCommonPlaces`.
 * - Liens de destination : Une fois le graphe chargé, lit ?depuis= et ?vers= dans 
 * l'adresse (shared/js/links.js) et pré-remplit l'itinéraire.
 * - Mode Navigation (GPS) : Lors du clic sur "C'est parti", appelle `RouteCtrl` 
 * pour calculer le chemin (A*) et générer les étapes textuelles. Il active 
 * ensuite une interface simplifiée (Carte de navigation en haut de l'écran) 
 * et permet de passer d'une étape à l'autre, en modifiant automatiquement 
 * l'étage actif et la vue de la caméra (flyTo).
 * - Gestion des filtres : Capture les clics sur les préférences d'itinéraire 
 * (PMR, Intérieur/Extérieur) et met à jour le state.
 * * FLUX DE DONNÉES / TRAVAIL :
 * 1. Initialisation : Déclenche silencieusement `loadGraphData()` (dataController.js) 
 * pour télécharger le graphe JSON.
 * 2. Interaction Menu/Recherche : L'utilisateur navigue dans les menus. `main.js` 
 * manipule les classes CSS (`hidden`, `transform`) pour animer les panneaux et 
 * interroge les données pour proposer des suggestions de salles.
 * 3. Interaction Carte/GPS : L'utilisateur définit un point A et un point B. `main.js` 
 * demande à `RouteCtrl` la liste des instructions. Il boucle ensuite sur ce 
 * tableau (currentSteps) à chaque clic sur "Suivant/Précédent", en synchronisant 
 * la carte Leaflet et l'étage affiché.
 **/

import { map, setFloor, filterMapElements } from './map.js';
import { loadGraphData } from './controllers/dataController.js';
import * as RouteCtrl from './controllers/routeController.js';
import * as UI from './views/ui.js';
import { state } from './state.js';
import { getCommonPlaces, matchesSearch, isSearchable } from '../../shared/js/places.js';
import { parseDestinationParams, findNodeByName } from '../../shared/js/links.js';

document.addEventListener('DOMContentLoaded', () => {
    // Chargement automatique des données du campus
    // (on garde la promesse pour construire les lieux courants une fois le graphe chargé)
    const graphLoaded = loadGraphData();

    // ==========================================
    // GESTION DU MENU DES ÉTAGES
    // ==========================================
    const btnToggleFloors = document.getElementById('btn-toggle-floors');
    const floorMenu = document.getElementById('floor-menu');
    const floorBtns = document.querySelectorAll('.floor-btn');

    btnToggleFloors.addEventListener('click', () => {
        floorMenu.classList.remove('hidden');
        btnToggleFloors.classList.add('hidden'); 
        const activeBtn = floorMenu.querySelector('.floor-btn.active');
        if (activeBtn) {
            floorMenu.scrollTop = (activeBtn.offsetTop + activeBtn.clientHeight) - floorMenu.clientHeight;
        } else {
            floorMenu.scrollTop = floorMenu.scrollHeight;
        }
    });

    floorBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const selectedFloor = e.target.getAttribute('data-floor');
            UI.updateFloorMenuUI(selectedFloor);
            
            floorMenu.classList.add('hidden');
            btnToggleFloors.classList.remove('hidden');

            setFloor(selectedFloor);
            filterMapElements(selectedFloor);
        });
    });

    // ==========================================
    // VARIABLES DES OVERLAYS ET ÉTATS
    // ==========================================
    const searchTrigger = document.getElementById('main-search-trigger');
    const minimizedRouteTrigger = document.getElementById('minimized-route-trigger');
    const searchOverlay = document.getElementById('search-overlay');
    const routeOverlay = document.getElementById('route-overlay');
    const btnCloseSearch = document.getElementById('btn-close-search');
    const btnCloseRoute = document.getElementById('btn-close-route');
    const btnCancelRouteMini = document.getElementById('btn-cancel-route-mini');
    const searchInput = document.getElementById('active-search-input');
    const mainSearchInput = searchTrigger.querySelector('input');
    const miniRouteText = document.getElementById('mini-route-text');
    const routeStartInput = document.getElementById('route-start-input');
    const routeEndInput = document.getElementById('route-end-input');
    const commonPlacesSection = document.getElementById('common-places');
    const searchResultsSection = document.getElementById('search-results');
    const dynamicResultsList = document.getElementById('dynamic-results-list');
    const commonPlacesList = document.getElementById('common-places-list');

    let currentSearchTarget = 'end'; 
    state.startNode = null;
    state.endNode = null;

    // ==========================================
    // GESTION DE L'HISTORIQUE (BOUTON RETOUR)
    // ==========================================
    const setOverlayHash = () => {
        if (window.location.hash !== '#active') history.pushState(null, null, '#active');
    };

    const clearOverlayHash = (skipHistory) => {
        if (!skipHistory && window.location.hash === '#active') history.back();
    };

    window.addEventListener('popstate', () => {
        if (window.location.hash === '') {
            if (!searchOverlay.classList.contains('hidden')) minimizeSearchOverlay(true);
            else if (!routeOverlay.classList.contains('hidden')) minimizeRouteOverlay(true);
        }
    });

    // ==========================================
    // LOGIQUE DE RÉDUCTION & FERMETURE
    // ==========================================
    const minimizeSearchOverlay = (skipHistory = false) => {
        clearOverlayHash(skipHistory);
        searchOverlay.classList.add('hidden');
        setTimeout(() => { searchOverlay.style.transform = ''; }, 200);
        mainSearchInput.value = searchInput.value;
        if (state.startNode || state.endNode) openRouteOverlay();
    };

    const minimizeRouteOverlay = (skipHistory = false) => {
        clearOverlayHash(skipHistory);
        routeOverlay.classList.add('hidden');
        setTimeout(() => { routeOverlay.style.transform = ''; }, 200);
        searchTrigger.classList.add('hidden');
        minimizedRouteTrigger.classList.remove('hidden');
        const startName = state.startNode ? state.startNode.userData.name : '...';
        const endName = state.endNode ? state.endNode.userData.name : '...';
        miniRouteText.value = `${startName} ➔ ${endName}`;
    };

    const closeSearchOverlay = (skipHistory = false) => {
        clearOverlayHash(skipHistory);
        searchOverlay.classList.add('hidden');
        setTimeout(() => { searchOverlay.style.transform = ''; }, 200);
        searchInput.value = ''; 
        mainSearchInput.value = '';
        commonPlacesSection.classList.remove('hidden');
        searchResultsSection.classList.add('hidden');
        if (state.startNode || state.endNode) openRouteOverlay();
        else {
            state.targetNode = null;
            filterMapElements(state.currentFloor);
        }
    };

    const closeRouteOverlay = (skipHistory = false) => {
        clearOverlayHash(skipHistory);
        routeOverlay.classList.add('hidden');
        setTimeout(() => { routeOverlay.style.transform = ''; }, 200);
        
        state.startNode = null;
        state.endNode = null;
        state.targetNode = null;
        state.activeRouteNodes = [];
        state.activeRoutePaths = [];
        
        routeStartInput.value = '';
        routeEndInput.value = '';
        mainSearchInput.value = ''; 
        searchInput.value = '';
        
        minimizedRouteTrigger.classList.add('hidden');
        searchTrigger.classList.remove('hidden');
        filterMapElements(state.currentFloor);
    };

    const openSearchOverlay = (target) => {
        setOverlayHash();
        if (currentSearchTarget !== target) {
            searchInput.value = '';
            commonPlacesSection.classList.remove('hidden');
            searchResultsSection.classList.add('hidden');
        }
        currentSearchTarget = target;
        routeOverlay.classList.add('hidden');
        minimizedRouteTrigger.classList.add('hidden');
        searchTrigger.classList.remove('hidden');
        searchOverlay.classList.remove('hidden');
        searchOverlay.style.transform = 'translateY(0)';
        searchInput.focus();
    };

    const openRouteOverlay = () => {
        setOverlayHash();
        searchOverlay.classList.add('hidden');
        minimizedRouteTrigger.classList.add('hidden');
        searchTrigger.classList.remove('hidden');
        routeOverlay.classList.remove('hidden');
        routeOverlay.style.transform = 'translateY(0)';
    };

    searchTrigger.addEventListener('click', () => openSearchOverlay('end'));
    routeStartInput.addEventListener('click', () => openSearchOverlay('start'));
    routeEndInput.addEventListener('click', () => openSearchOverlay('end'));
    
    minimizedRouteTrigger.addEventListener('click', (e) => {
        if (!e.target.closest('#btn-cancel-route-mini')) openRouteOverlay();
    });
    
    btnCloseSearch.addEventListener('click', () => closeSearchOverlay());
    btnCloseRoute.addEventListener('click', () => closeRouteOverlay());
    btnCancelRouteMini.addEventListener('click', () => closeRouteOverlay());

    // ==========================================
    // SÉLECTION D'UN LIEU & MOTEUR DE RECHERCHE
    // ==========================================
    const selectLocation = (node) => {
        UI.updateFloorMenuUI(node.userData.floor);
        setFloor(node.userData.floor);
        state.targetNode = node; 
        filterMapElements(node.userData.floor);
        map.flyTo(node.getLatLng(), 19, { duration: 1.5 });

        if (currentSearchTarget === 'start') {
            state.startNode = node;
            routeStartInput.value = node.userData.name;
            mainSearchInput.value = node.userData.name;
            openRouteOverlay(); 
        } else if (currentSearchTarget === 'end') {
            state.endNode = node;
            routeEndInput.value = node.userData.name;
            openRouteOverlay(); 
        }
    };

    searchInput.addEventListener('input', (e) => {
        const val = e.target.value.toLowerCase().trim();
        if (val === '') {
            commonPlacesSection.classList.remove('hidden');
            searchResultsSection.classList.add('hidden');
        } else {
            commonPlacesSection.classList.add('hidden');
            searchResultsSection.classList.remove('hidden');
            
            // Salles, toilettes et lieux courants dont le nom ou un mot-clé contient la requête
            // (sans tenir compte des accents)
            const filtered = state.nodes.filter(n => isSearchable(n.userData) && matchesSearch(n.userData, val));
            UI.renderSearchResults(filtered, dynamicResultsList, selectLocation);
        }
    });

    // Lieux courants : générés à partir des nœuds marqués "Lieu courant" dans l'admin,
    // une fois le graphe chargé (loadGraphData est asynchrone)
    graphLoaded.then(() => {
        const places = getCommonPlaces(state.nodes.map(n => n.userData));
        UI.renderCommonPlaces(places, commonPlacesList, (place) => {
            const node = state.nodes.find(n => n.userData.id === place.id);
            if (node) selectLocation(node);
        });

        applyDestinationLink();
    });

    // Lien de destination : communaute/?depuis=Entrée%20Est&vers=P1-4000
    // On remplit d'abord le départ puis la destination, pour que la carte
    // finisse centrée sur la destination. Voir docs/liens-destination.md.
    const applyDestinationLink = () => {
        const link = parseDestinationParams(window.location.search);
        const nodesData = state.nodes.map(n => n.userData);
        const missing = [];

        [['depuis', 'start'], ['vers', 'end']].forEach(([param, target]) => {
            const name = link[param];
            if (!name) return;
            const data = findNodeByName(nodesData, name);
            const node = data && state.nodes.find(n => n.userData.id === data.id);
            if (!node) {
                missing.push(name);
                return;
            }
            currentSearchTarget = target;
            selectLocation(node);
        });

        if (missing.length > 0) UI.showMessage(`Lieu introuvable : ${missing.join(', ')}`);
    };

    UI.setupSwipeToClose(searchOverlay, () => minimizeSearchOverlay());
    UI.setupSwipeToClose(routeOverlay, () => minimizeRouteOverlay());

    map.on('click', () => {
        if (!floorMenu.classList.contains('hidden')) {
            floorMenu.classList.add('hidden');
            btnToggleFloors.classList.remove('hidden');
        }
        if (!searchOverlay.classList.contains('hidden')) minimizeSearchOverlay();
        if (!routeOverlay.classList.contains('hidden')) minimizeRouteOverlay();
    });

    // ==========================================
    // ETAT DE NAVIGATION ACTIVE (GPS)
    // ==========================================
    let currentSteps = []; 
    let activeStepIndex = 0; 
    const mapElement = document.getElementById('map');

    const updateNavigationUI = () => {
        if (currentSteps.length === 0) return;
        const step = currentSteps[activeStepIndex];
        
        UI.updateNavigationCard(step, activeStepIndex, currentSteps.length);

        if (state.currentFloor !== step.node.userData.floor) {
            setFloor(step.node.userData.floor);
            UI.updateFloorMenuUI(step.node.userData.floor);
        }

        state.activeRoutePaths = routeOverlay.fullRoutePaths.slice(step.pathIndex);
        filterMapElements(state.currentFloor);
        map.flyTo(step.node.getLatLng(), 19, {duration: 0.5});
        /*mapElement.style.transform = step.angle !== 0 ? `rotate(${step.angle}deg)` : `rotate(0deg)`;*/
    };

    document.getElementById('btn-prev-step').addEventListener('click', () => {
        if (activeStepIndex > 0) { activeStepIndex--; updateNavigationUI(); }
    });

    document.getElementById('btn-next-step').addEventListener('click', () => {
        if (activeStepIndex < currentSteps.length - 1) { activeStepIndex++; updateNavigationUI(); }
    });

    document.getElementById('btn-quit-navigation').addEventListener('click', () => {
        UI.toggleNavigationMode(false);
        state.activeRoutePaths = routeOverlay.fullRoutePaths; // Restaure la ligne
        filterMapElements(state.currentFloor);
        openRouteOverlay(); 
    });

    // Démarre le guidage sur un itinéraire donné (premier ou alternatif)
    const launchRoute = (route) => {
        state.activeRouteNodes = route.nodes;
        routeOverlay.fullRoutePaths = route.paths;
        state.activeRoutePaths = route.paths;

        currentSteps = RouteCtrl.generateItinerarySteps(route);
        activeStepIndex = 0;

        document.getElementById('btn-other-route').classList.remove('hidden');
        UI.toggleNavigationMode(true); // Cache tout le bas et ouvre le GPS
        updateNavigationUI();
    };

    document.getElementById('btn-lets-go').addEventListener('click', () => {
        if (!state.startNode || !state.endNode) return UI.showToast("Veuillez définir un départ et une arrivée.", 'warning');

        const route = RouteCtrl.calculateRoute(state.startNode, state.endNode);
        if (route) {
            launchRoute(route);
        } else {
            UI.showToast("Aucun itinéraire trouvé.", 'error');
        }
    });

    // Second itinéraire proposé : on écarte le tronçon le plus coûteux du trajet
    document.getElementById('btn-other-route').addEventListener('click', () => {
        if (!state.startNode || !state.endNode) return;

        const alternative = RouteCtrl.calculateAlternativeRoute(state.startNode, state.endNode);
        if (!alternative) return UI.showToast("Aucun autre chemin trouvé.", 'info');

        launchRoute(alternative);
        UI.showToast("Autre chemin proposé.", 'info');
    });

    // ==========================================
    // GESTION DES OPTIONS D'ITINÉRAIRE
    // ==========================================
    // On récupére les boutons dans la section ".route-options"
    const pmrGroupBtns = document.querySelectorAll('.route-options:nth-of-type(1) .toggle-btn');
    const envGroupBtns = document.querySelectorAll('.route-options:nth-of-type(3) .toggle-btn');

    // Bouton "Marche"
    pmrGroupBtns[0].addEventListener('click', () => {
        pmrGroupBtns[0].classList.add('active');
        pmrGroupBtns[1].classList.remove('active');
        state.routePrefPmr = false;
    });

    // Bouton "Fauteuil (PMR)"
    pmrGroupBtns[1].addEventListener('click', () => {
        pmrGroupBtns[1].classList.add('active');
        pmrGroupBtns[0].classList.remove('active');
        state.routePrefPmr = true;
    });

    // Bouton "Extérieur"
    envGroupBtns[0].addEventListener('click', () => {
        envGroupBtns[0].classList.add('active');
        envGroupBtns[1].classList.remove('active');
        state.routePrefEnvironment = 'outdoor';
    });

    // Bouton "Intérieur"
    envGroupBtns[1].addEventListener('click', () => {
        envGroupBtns[1].classList.add('active');
        envGroupBtns[0].classList.remove('active');
        state.routePrefEnvironment = 'indoor';
    });
});