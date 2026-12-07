/**
 * ====================================================================
 * APPLICATION : OuQAC - Panel Communauté
 * FICHIER : main.js
 * RÔLE : Orchestration de l'expérience publique mobile (feat/PWA)
 * ====================================================================
 * MACHINE A ETATS :
 *   home      : carte + barre de recherche (peek)
 *   place     : fiche d'un lieu (mid)
 *   origin    : choix du depart (mid/full)
 *   preview   : apercu du trajet + option sans escalier (mid)
 *   guide     : guidage etape par etape (peek quand reduit)
 *   arrived   : ecran d'arrivee (mid)
 *
 * Persistance : destination, depart, preference et etape sont ecrits
 *   dans localStorage via persistence.js a chaque transition, pour que
 *   l'utilisateur puisse ranger son telephone et reprendre.
 **/

import { map, setFloor, filterMapElements, flyToLatLng, buildingAt, floorsAvailable } from './map.js';
import { loadGraphData } from './controllers/dataController.js';
import * as RouteCtrl from './controllers/routeController.js';
import * as UI from './views/ui.js';
import { state } from './state.js';
import { Sheet } from './sheet.js';
import { groupSteps } from './stepGrouper.js';
import { getCommonPlaces, matchesSearch, isSearchable } from '../../shared/js/places.js';
import { parseDestinationParams, findNodeByName } from '../../shared/js/links.js';
import { loadSession, saveSession, clearSession } from './persistence.js';

const ENTRANCE_PATTERNS = [
    /sortie/i,
    /rue/i,
    /ext/i,
    /entr[ée]e/i,
    /passerelle/i
];

function isEntrance(data) {
    if (!data || !data.name) return false;
    return ENTRANCE_PATTERNS.some(re => re.test(data.name));
}

function nodeById(id) {
    if (!id) return null;
    return state.nodes.find(n => n.userData.id === id) || null;
}

function dataOf(node) {
    return node && node.userData ? node.userData : null;
}

function sheetHeightPx() {
    const sheet = document.getElementById('sheet');
    return sheet ? sheet.getBoundingClientRect().height : 0;
}

// Hauteur ATTENDUE de la fiche selon un palier donné, sans dépendre du
// moment où CSS a fini de transitionner : utile pour cadrer un lieu
// au-dessus d'une fiche qui s'apprête à monter.
function sheetHeightFor(level) {
    const vh = window.innerHeight || 800;
    if (level === 'peek') return 112;
    if (level === 'mid') return Math.round(vh * 0.48);
    if (level === 'full') return Math.round(vh * 0.9);
    return sheetHeightPx();
}

document.addEventListener('DOMContentLoaded', () => {
    const sheet = new Sheet(document.getElementById('sheet'));
    const graphLoaded = loadGraphData();

    // ----------------------------------------------------------------
    // SELECTEUR D'ETAGES
    // ----------------------------------------------------------------
    const btnFloorPicker = document.getElementById('btn-floor-picker');
    UI.renderFloorMenu(floorsAvailable(), state.currentFloor, (floor) => {
        setFloor(floor);
        UI.updateFloorChip(floor);
        filterMapElements(floor);
        updateBuildingPill();
    });

    btnFloorPicker.addEventListener('click', () => UI.toggleFloorMenu());
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.floor-selector')) UI.toggleFloorMenu(false);
    });

    function changeFloor(floor) {
        if (String(state.currentFloor) === String(floor)) return;
        setFloor(floor);
        UI.updateFloorChip(floor);
        filterMapElements(floor);
    }

    // ----------------------------------------------------------------
    // ETAT DE L'ECRAN (machine a etats)
    // ----------------------------------------------------------------
    function goTo(screen) {
        state.screen = screen;
        UI.showScreen(screen);
        if (screen === 'home') sheet.setLevel('peek');
        else if (screen === 'place' || screen === 'preview' || screen === 'arrived') sheet.setLevel('mid');
        else if (screen === 'origin') sheet.setLevel('mid');
        else if (screen === 'guide') sheet.setLevel('mid');
        persistCurrent();
    }

    function persistCurrent() {
        saveSession({
            destinationId: state.endNode ? state.endNode.userData.id : null,
            originId: state.startNode ? state.startNode.userData.id : null,
            noStairs: state.noStairs,
            screen: state.screen,
            stepIndex: state.stepIndex
        });
    }

    function updateBuildingPill() {
        const center = map.getCenter();
        const building = buildingAt(center);
        UI.updateBuildingPill(building);
    }

    // ----------------------------------------------------------------
    // CLIC SUR UNE SALLE DE LA CARTE
    // ----------------------------------------------------------------
    function bindMarkerClicks() {
        state.nodes.forEach(marker => {
            if (!marker.options.interactive) return;
            if (marker.__ouqacBound) return;
            marker.on('click', () => {
                openPlace(marker);
            });
            marker.__ouqacBound = true;
        });
    }

    // ----------------------------------------------------------------
    // ECRAN "HOME" : RECHERCHE
    // ----------------------------------------------------------------
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');
    const resultsBox = document.getElementById('results');

    function renderHomeResults(query) {
        const q = (query || '').trim();
        searchClear.hidden = q === '';
        if (q === '') {
            // Affiche les lieux courants quand rien n'est tape
            const common = getCommonPlaces(state.nodes.map(dataOf));
            if (common.length === 0) {
                UI.renderResults(resultsBox, [], { emptyHint: null, onPick: () => {} });
                return;
            }
            UI.renderResults(resultsBox, common, {
                onPick: (data) => {
                    const node = nodeById(data.id);
                    if (node) openPlace(node);
                }
            });
            return;
        }
        const matches = state.nodes
            .map(dataOf)
            .filter(d => d && isSearchable(d) && matchesSearch(d, q))
            .slice(0, 50);

        UI.renderResults(resultsBox, matches, {
            emptyHint: 'Essaie sans tiret, sans espace ou un mot-clé.',
            onPick: (data) => {
                const node = nodeById(data.id);
                if (node) openPlace(node);
            }
        });
    }

    searchInput.addEventListener('focus', () => {
        sheet.setLevel('full');
    });

    searchInput.addEventListener('blur', () => {
        // Si rien d'autre n'est actif, on redescend
        setTimeout(() => {
            if (document.activeElement && document.activeElement.closest('.screen-home')) return;
            if (state.screen === 'home' && !searchInput.value) sheet.setLevel('peek');
        }, 50);
    });

    searchInput.addEventListener('input', () => renderHomeResults(searchInput.value));

    searchClear.addEventListener('click', () => {
        searchInput.value = '';
        renderHomeResults('');
        searchInput.focus();
    });

    // Tap sur la carte : reduit la fiche et masque le clavier
    map.on('click', () => {
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }
        if (state.screen === 'home') sheet.setLevel('peek');
        else if (state.screen === 'place') sheet.setLevel('peek');
        else if (state.screen === 'guide') sheet.setLevel('peek');
    });

    map.on('moveend', updateBuildingPill);

    // ----------------------------------------------------------------
    // ECRAN "PLACE" : FICHE D'UN LIEU
    // ----------------------------------------------------------------
    function openPlace(node) {
        if (!node) return;
        const data = node.userData;
        state.targetNode = node;
        state.endNode = node;
        changeFloor(data.floor);
        filterMapElements(data.floor);

        UI.renderPlaceCard(data, {
            onClose: closePlace,
            onGo: () => openOrigin()
        });
        goTo('place');
        // Centre la salle au-dessus de la hauteur CIBLE de la fiche (mid),
        // pas de la hauteur actuelle au moment du clic.
        flyToLatLng(node.getLatLng(), { zoom: 20, sheetHeight: sheetHeightFor('mid') });
    }

    function closePlace() {
        state.targetNode = null;
        state.endNode = null;
        filterMapElements();
        searchInput.value = '';
        renderHomeResults('');
        goTo('home');
    }

    // ----------------------------------------------------------------
    // ECRAN "ORIGIN" : D'OU PARS-TU ?
    // ----------------------------------------------------------------
    const originInput = document.getElementById('origin-input');
    const originClear = document.getElementById('origin-clear');
    const originResultsBox = document.getElementById('origin-results');
    const originResultsTitle = document.getElementById('origin-results-title');
    const originEntrancesBox = document.getElementById('origin-entrances');

    function openOrigin() {
        const entrances = state.nodes
            .map(dataOf)
            .filter(d => d && isEntrance(d))
            .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

        UI.renderResults(originEntrancesBox, entrances, {
            onPick: (data) => {
                const node = nodeById(data.id);
                if (node) chooseOrigin(node);
            }
        });

        originInput.value = '';
        originClear.hidden = true;
        originResultsTitle.hidden = true;
        originResultsBox.innerHTML = '';
        const entrancesSection = document.getElementById('origin-entrances');
        const entrancesTitle = document.querySelector('.screen-origin .section-title');
        if (entrancesSection) entrancesSection.hidden = false;
        if (entrancesTitle) entrancesTitle.hidden = false;

        document.getElementById('origin-back').onclick = () => {
            if (state.targetNode) openPlace(state.targetNode);
            else goTo('home');
        };

        goTo('origin');
    }

    originInput.addEventListener('focus', () => sheet.setLevel('full'));
    originInput.addEventListener('input', () => {
        const q = originInput.value.trim();
        originClear.hidden = q === '';
        const entrancesSection = document.getElementById('origin-entrances');
        const entrancesTitle = document.querySelector('.screen-origin .section-title');
        if (q === '') {
            originResultsTitle.hidden = true;
            originResultsBox.innerHTML = '';
            entrancesSection.hidden = false;
            if (entrancesTitle) entrancesTitle.hidden = false;
            return;
        }
        entrancesSection.hidden = true;
        if (entrancesTitle) entrancesTitle.hidden = true;
        const matches = state.nodes
            .map(dataOf)
            .filter(d => d && (isSearchable(d) || isEntrance(d)) && matchesSearch(d, q))
            .slice(0, 50);
        originResultsTitle.hidden = false;
        UI.renderResults(originResultsBox, matches, {
            emptyHint: 'Essaie un numéro de salle proche.',
            onPick: (data) => {
                const node = nodeById(data.id);
                if (node) chooseOrigin(node);
            }
        });
    });

    originClear.addEventListener('click', () => {
        originInput.value = '';
        originClear.hidden = true;
        originResultsTitle.hidden = true;
        originResultsBox.innerHTML = '';
        originInput.focus();
    });

    function chooseOrigin(node) {
        if (!node) return;
        if (!state.endNode) {
            // cas limite : destination perdue, on repasse par la recherche
            UI.showToast('Choisis d\'abord une destination.', 'warning');
            goTo('home');
            return;
        }
        state.startNode = node;
        openPreview();
    }

    // ----------------------------------------------------------------
    // ECRAN "PREVIEW" : APERCU DU TRAJET
    // ----------------------------------------------------------------
    function computeRoute() {
        state.routePrefPmr = state.noStairs; // reutilise le filtre "pas d'escalier" du routeController
        return RouteCtrl.calculateRoute(state.startNode, state.endNode);
    }

    function openPreview() {
        const startData = dataOf(state.startNode);
        const endData = dataOf(state.endNode);

        if (startData && endData && startData.id === endData.id) {
            UI.renderPreview({
                origin: startData, destination: endData,
                groupedSteps: null, warning: '<strong>Tu es déjà à destination.</strong>',
                noStairs: state.noStairs
            }, { onBack: () => openOrigin(), onStart: () => {}, onToggleNoStairs: toggleNoStairs });
            goTo('preview');
            return;
        }

        const route = computeRoute();
        if (!route) {
            UI.renderPreview({
                origin: startData, destination: endData,
                groupedSteps: null,
                warning: state.noStairs
                    ? 'Aucun chemin sans escalier entre ces deux points. Essaie un autre départ ou décoche « Sans escalier ».'
                    : 'Aucun chemin trouvé. Essaie un autre départ ou une autre destination.',
                noStairs: state.noStairs
            }, { onBack: () => openOrigin(), onStart: () => {}, onToggleNoStairs: toggleNoStairs });
            goTo('preview');
            return;
        }

        state.activeRoute = route;
        state.activeRouteNodes = route.nodes;
        state.activeRoutePaths = route.paths;
        state.groupedSteps = groupSteps(RouteCtrl.generateItinerarySteps(route));
        state.stepIndex = 0;

        // Affiche l'étage du départ pour l'aperçu (le guidage les changera ensuite)
        if (startData && startData.floor !== undefined) {
            changeFloor(startData.floor);
        }
        filterMapElements();
        fitRouteBounds();

        UI.renderPreview({
            origin: startData, destination: endData,
            groupedSteps: state.groupedSteps, warning: null,
            noStairs: state.noStairs
        }, {
            onBack: () => openOrigin(),
            onStart: () => startGuide(),
            onToggleNoStairs: toggleNoStairs
        });
        goTo('preview');
    }

    function toggleNoStairs(value) {
        state.noStairs = !!value;
        persistCurrent();
        openPreview();
    }

    function fitRouteBounds() {
        if (!state.activeRoute) return;
        const coords = state.activeRouteNodes.map(id => {
            const n = nodeById(id);
            return n ? n.getLatLng() : null;
        }).filter(Boolean);
        if (coords.length < 2) return;
        const bounds = L.latLngBounds(coords);
        const h = sheetHeightPx();
        map.fitBounds(bounds, {
            paddingTopLeft: [40, 60],
            paddingBottomRight: [40, h + 20],
            maxZoom: 20,
            animate: true,
            duration: 0.6
        });
    }

    // ----------------------------------------------------------------
    // ECRAN "GUIDE" : GUIDAGE
    // ----------------------------------------------------------------
    function startGuide() {
        if (!state.groupedSteps || state.groupedSteps.length === 0) return;
        state.stepIndex = 0;
        goTo('guide');
        renderCurrentStep();
    }

    function renderCurrentStep() {
        const step = state.groupedSteps[state.stepIndex];
        if (!step) return;
        const floor = step.fromFloor || (dataOf(step.node) || {}).floor;
        if (floor !== undefined && floor !== null) changeFloor(floor);
        if (step.node) {
            flyToLatLng(step.node.getLatLng(), { zoom: 20, sheetHeight: sheetHeightFor('mid') });
        }

        UI.renderGuide(step, state.stepIndex, state.groupedSteps.length, {
            onPrev: prevStep,
            onNext: nextStep,
            onOverview: () => {
                sheet.setLevel('peek');
                fitRouteBounds();
            },
            onLost: lostHere,
            onArrived: () => openArrived(),
            onFloorAck: () => {
                if (step.toFloor !== undefined && step.toFloor !== null) changeFloor(step.toFloor);
                nextStep();
            },
            floorAckLabel: step.toFloor !== undefined && step.toFloor !== null ? `Je suis au niveau ${step.toFloor}` : null
        });
        persistCurrent();
    }

    function nextStep() {
        if (state.stepIndex < state.groupedSteps.length - 1) {
            state.stepIndex++;
            renderCurrentStep();
        }
    }

    function prevStep() {
        if (state.stepIndex > 0) {
            state.stepIndex--;
            renderCurrentStep();
        }
    }

    function lostHere() {
        // Garde destination et preference, on remonte au choix du depart
        state.startNode = null;
        state.activeRoute = null;
        state.activeRouteNodes = [];
        state.activeRoutePaths = [];
        filterMapElements();
        openOrigin();
    }

    // ----------------------------------------------------------------
    // ECRAN "ARRIVED" : ARRIVEE
    // ----------------------------------------------------------------
    function openArrived() {
        UI.renderArrived(dataOf(state.endNode), {
            onEnd: () => endTrip()
        });
        goTo('arrived');
    }

    function endTrip() {
        state.startNode = null;
        state.endNode = null;
        state.targetNode = null;
        state.activeRoute = null;
        state.activeRouteNodes = [];
        state.activeRoutePaths = [];
        state.groupedSteps = [];
        state.stepIndex = 0;
        filterMapElements();
        clearSession();
        searchInput.value = '';
        renderHomeResults('');
        goTo('home');
    }

    // ----------------------------------------------------------------
    // BANNIERE DE REPRISE
    // ----------------------------------------------------------------
    function offerResume(session) {
        const end = nodeById(session.destinationId);
        if (!end) return false;
        UI.showResumeBanner({
            text: `Vers ${end.userData.name}`,
            onResume: () => {
                UI.hideResumeBanner();
                state.endNode = end;
                state.targetNode = end;
                state.noStairs = !!session.noStairs;
                const start = nodeById(session.originId);
                if (start && session.screen === 'guide') {
                    state.startNode = start;
                    const route = computeRoute();
                    if (route) {
                        state.activeRoute = route;
                        state.activeRouteNodes = route.nodes;
                        state.activeRoutePaths = route.paths;
                        state.groupedSteps = groupSteps(RouteCtrl.generateItinerarySteps(route));
                        state.stepIndex = Math.min(session.stepIndex || 0, state.groupedSteps.length - 1);
                        filterMapElements();
                        goTo('guide');
                        renderCurrentStep();
                        return;
                    }
                }
                if (start && session.screen === 'preview') {
                    state.startNode = start;
                    openPreview();
                    return;
                }
                openPlace(end);
            },
            onEnd: () => {
                UI.hideResumeBanner();
                endTrip();
            }
        });
        return true;
    }

    // ----------------------------------------------------------------
    // CHARGEMENT INITIAL + REPRISE
    // ----------------------------------------------------------------
    graphLoaded.then(() => {
        bindMarkerClicks();
        renderHomeResults('');

        // Liens directs ?depuis= / ?vers=
        const link = parseDestinationParams(window.location.search);
        const nodesData = state.nodes.map(dataOf);
        const missing = [];
        let hasFrom = false;
        let hasTo = false;
        if (link.depuis) {
            const d = findNodeByName(nodesData, link.depuis);
            const node = d && nodeById(d.id);
            if (node) { state.startNode = node; hasFrom = true; }
            else missing.push(link.depuis);
        }
        if (link.vers) {
            const d = findNodeByName(nodesData, link.vers);
            const node = d && nodeById(d.id);
            if (node) { state.endNode = node; state.targetNode = node; hasTo = true; }
            else missing.push(link.vers);
        }
        if (missing.length > 0) UI.showMessage(`Lieu introuvable : ${missing.join(', ')}`);

        if (hasFrom && hasTo) {
            openPreview();
        } else if (hasTo) {
            openPlace(state.endNode);
        } else {
            // Reprise depuis la derniere session (si pas de lien direct)
            const session = loadSession();
            if (session && session.destinationId && !offerResume(session)) {
                clearSession();
            }
        }

        updateBuildingPill();
    });

    // ----------------------------------------------------------------
    // SERVICE WORKER : BANNIERE "DISPONIBLE HORS LIGNE"
    // ----------------------------------------------------------------
    let caching = true;
    if ('serviceWorker' in navigator) {
        UI.setOfflineStatus({ mode: 'loading', text: 'Préparation hors ligne…' });
    }
    window.addEventListener('ouqac:sw-unavailable', () => {
        caching = false;
        UI.setOfflineStatus({ mode: 'hidden' });
    });

    window.addEventListener('ouqac:cache-progress', (e) => {
        const d = e.detail || {};
        if (!d.total) return;
        const pct = Math.round((d.loaded / d.total) * 100);
        UI.setOfflineStatus({ mode: 'loading', text: `Préparation hors ligne… ${pct}%` });
    });
    window.addEventListener('ouqac:cache-ready', () => {
        caching = false;
        UI.setOfflineStatus({ mode: 'ready', text: 'Disponible hors ligne' });
        setTimeout(() => UI.setOfflineStatus({ mode: 'hidden' }), 4000);
    });
    window.addEventListener('ouqac:cache-error', () => {
        caching = false;
        UI.setOfflineStatus({
            mode: 'error',
            text: 'Préparation hors ligne incomplète',
            actionLabel: 'Réessayer',
            onAction: () => {
                UI.setOfflineStatus({ mode: 'loading', text: 'Nouvelle tentative…' });
                if (window.__ouqacSW && window.__ouqacSW.active) {
                    window.__ouqacSW.active.postMessage({ type: 'retry-precache' });
                }
            }
        });
    });

    // Si le SW est deja controleur sans message (recharge), on l'annonce
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        // Pas de certitude que le precache soit complet ; on tente une maj passive apres 4s
        setTimeout(() => {
            if (caching) UI.setOfflineStatus({ mode: 'hidden' });
        }, 4000);
    }
});
