/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : tasks.js
 * RÔLE : Déclaration des tâches et de leurs critères de réussite
 * ====================================================================
 *
 * Chaque tâche expose :
 * - id         : identifiant court (T1 à T24)
 * - category   : recherche, plan, itineraire, accessibilite ou guidage. Chaque
 *                participant reçoit UNE tâche de chaque catégorie, tirée au sort
 *                (voir drawTasks plus bas) : 5 tâches parmi la base de 24.
 * - title      : libellé court pour le bandeau de progression
 * - scenario   : consigne affichée au participant, sans mode d'emploi
 * - timeoutMs  : limite de temps avant abandon automatique
 * - check(s)   : prédicat booléen évalué toutes les 500 ms sur l'objet
 *                `state` de l'application. Retourne true quand la tâche
 *                est accomplie. Les critères sont documentés dans
 *                docs/tests-utilisabilite/02-taches.md.
 * - setup      : (facultatif) scénario « déjà commencé ». { from, to, screen,
 *                stepIndex } : avant la tâche, le runner enregistre ce trajet
 *                comme le fait le PWA (reprise) et recharge la page, qui
 *                s'ouvre alors directement sur l'aperçu (screen: 'preview')
 *                ou en plein guidage (screen: 'guide'). from et to sont des
 *                noms de salles du graphe. Autres clés : autoResume: false
 *                (la page propose « Reprendre » au lieu de reprendre seule).
 *
 * Aucune tâche n'indique où cliquer. Les critères s'appuient sur l'état
 * final observable, pas sur la séquence d'actions.
 */

// state.startNode / endNode / targetNode sont des marqueurs Leaflet (L.Marker)
// dont les métadonnées métier vivent dans .userData (voir communaute/js/state.js
// et main.js:selectLocation). On gère le fallback .name au cas où le stockage
// évoluerait vers un objet nœud brut.
import { landmarkGroup } from '../../shared/js/places.js';

// Réglage d'affichage lu sur <html> (data-text, data-theme, data-contrast), absent hors navigateur
function displayPref(key) {
    return globalThis.document?.documentElement?.dataset?.[key];
}

function nodeName(n) {
    return n?.userData?.name ?? n?.name ?? null;
}

const definitions = [
    {
        id: 'T1',
        category: 'itineraire',
        title: 'Trajet entre deux salles',
        scenario: "Vous venez d'arriver et vous êtes dans le local P2-1. Votre prochain cours a lieu au local P3-3. Trouvez le chemin pour vous y rendre.",
        timeoutMs: 90_000,
        check: (s) =>
            nodeName(s.startNode) === 'P2-1' &&
            nodeName(s.endNode) === 'P3-3' &&
            (s.activeRouteNodes?.length ?? 0) > 0,
    },
    {
        id: 'T2',
        category: 'accessibilite',
        title: 'Trajet en fauteuil roulant',
        scenario: "Votre ami arrive en fauteuil roulant et doit se rendre du local P2-2 au local P4-4. Trouvez-lui un chemin adapté.",
        timeoutMs: 90_000,
        check: (s) =>
            s.routePrefPmr === true &&
            nodeName(s.startNode) === 'P2-2' &&
            nodeName(s.endNode) === 'P4-4' &&
            (s.activeRouteNodes?.length ?? 0) > 0,
    },
    {
        id: 'T3',
        category: 'recherche',
        title: 'Localiser une salle',
        scenario: "Vous voulez simplement voir sur le plan où se trouve le local V2-1450.",
        timeoutMs: 60_000,
        check: (s) =>
            nodeName(s.targetNode) === 'V2-1450' &&
            (s.activeRouteNodes?.length ?? 0) === 0,
    },
    {
        id: 'T4',
        category: 'plan',
        title: 'Changer de niveau',
        scenario: "Le plan affiche le niveau 0. Vous voulez consulter le plan du niveau 4.",
        timeoutMs: 45_000,
        // setFloor() stocke le niveau en chaîne ("0" à "4") dans state.currentFloor
        check: (s) => String(s.currentFloor) === '4',
    },
    {
        id: 'T5',
        category: 'itineraire',
        title: "Passer par l'extérieur",
        scenario: "Il fait très beau. Vous allez du local P2-1 au local V2-1450 et, si c'est possible, vous préférez passer par l'extérieur.",
        timeoutMs: 90_000,
        // Le critère mesure le choix « Extérieur » (segment « Type de chemin » de
        // l'aperçu, avec « Intérieur » par défaut et « Le plus court ») + un itinéraire lancé.
        check: (s) =>
            s.routePrefEnvironment === 'outdoor' &&
            nodeName(s.startNode) === 'P2-1' &&
            nodeName(s.endNode) === 'V2-1450' &&
            (s.activeRouteNodes?.length ?? 0) > 0,
    },
    {
        id: 'T6',
        category: 'recherche',
        title: 'Trouver des toilettes',
        scenario: "Vous avez besoin d'aller aux toilettes. Trouvez des toilettes sur le plan.",
        timeoutMs: 60_000,
        // Le PWA propose « Toilettes les plus proches » dans la recherche : la tâche mesure
        // si ce raccourci est découvert. Toute fiche de toilettes ouverte compte (type 'wc').
        check: (s) => s.targetNode?.userData?.type === 'wc',
    },
    {
        id: 'T7',
        category: 'guidage',
        title: 'Suivre le guidage jusqu\'à l\'arrivée',
        scenario: "L'itinéraire de P2-1 vers P3-3 est déjà affiché. Lancez le guidage et suivez-le étape par étape jusqu'à votre arrivée.",
        timeoutMs: 150_000,
        // Scénario déjà commencé : la page s'ouvre sur l'aperçu du trajet (voir `setup`).
        setup: { from: 'P2-1', to: 'P3-3', screen: 'preview' },
        check: (s) =>
            s.screen === 'arrived' &&
            nodeName(s.startNode) === 'P2-1' &&
            nodeName(s.endNode) === 'P3-3',
    },
    {
        id: 'T8',
        category: 'guidage',
        title: 'Se repérer pendant un guidage',
        scenario: "Vous suivez le guidage vers P3-3, mais vous ne reconnaissez plus les lieux autour de vous. Utilisez l'application pour vous repérer.",
        timeoutMs: 60_000,
        // Scénario déjà commencé : la page s'ouvre en plein guidage, à la deuxième étape.
        // Le bouton « Je me suis perdu » ouvre l'écran 'lost' (dernier repère confirmé).
        setup: { from: 'P2-1', to: 'P3-3', screen: 'guide', stepIndex: 1 },
        check: (s) => s.screen === 'lost',
    },
    // ---------------------------------------------------------------
    // Recherche
    // ---------------------------------------------------------------
    {
        id: 'T9', category: 'recherche', title: 'Ascenseur le plus proche',
        scenario: "Vous avez une poussette et vous voulez éviter les escaliers. Trouvez l'ascenseur le plus proche.",
        timeoutMs: 60_000,
        check: (s) => s.targetNode?.userData?.type === 'ascenseur',
    },
    {
        id: 'T10', category: 'recherche', title: 'Sortie la plus proche',
        scenario: "Vous devez quitter le bâtiment rapidement. Trouvez la sortie la plus proche.",
        timeoutMs: 60_000,
        check: (s) => landmarkGroup(s.targetNode?.userData) === 'entrees',
    },
    {
        id: 'T11', category: 'recherche', title: 'Trouver une salle',
        scenario: "On vous a donné rendez-vous au local V1-1260. Trouvez ce lieu sur l'application.",
        timeoutMs: 60_000,
        check: (s) => nodeName(s.targetNode) === 'V1-1260',
    },

    // ---------------------------------------------------------------
    // Plan
    // ---------------------------------------------------------------
    {
        id: 'T12', category: 'plan', title: 'Changer de pavillon',
        scenario: "Vous voulez consulter le plan du pavillon Sciences Santé.",
        timeoutMs: 45_000,
        check: (s) => s.currentBuilding === 'pss',
    },
    {
        id: 'T13', category: 'plan', title: 'Niveau 1 du pavillon Sciences Santé',
        scenario: "Vous voulez voir le plan du niveau 1 du pavillon Sciences Santé.",
        timeoutMs: 60_000,
        check: (s) => s.currentBuilding === 'pss' && String(s.currentFloor) === '1',
    },
    {
        id: 'T14', category: 'plan', title: "Ouvrir la fiche d'un lieu",
        scenario: "Sur la carte, ouvrez la fiche du local V2-1450 pour voir ses informations (sans préparer de trajet).",
        timeoutMs: 60_000,
        check: (s) => s.screen === 'place' && nodeName(s.targetNode) === 'V2-1450',
    },
    {
        id: 'T15', category: 'plan', title: 'Niveau 2 du pavillon Sciences Santé',
        scenario: "Vous cherchez un local au niveau 2 du pavillon Sciences Santé. Affichez ce plan.",
        timeoutMs: 60_000,
        check: (s) => s.currentBuilding === 'pss' && String(s.currentFloor) === '2',
    },

    // ---------------------------------------------------------------
    // Accessibilité
    // ---------------------------------------------------------------
    {
        id: 'T16', category: 'accessibilite', title: 'Agrandir le texte',
        scenario: "Le texte de l'application est trop petit pour vous. Agrandissez-le.",
        timeoutMs: 60_000,
        check: () => ['large', 'xlarge'].includes(displayPref('text')),
    },
    {
        id: 'T17', category: 'accessibilite', title: 'Thème sombre',
        scenario: "L'écran est trop éblouissant pour vous. Passez l'application en thème sombre.",
        timeoutMs: 60_000,
        check: () => displayPref('theme') === 'dark',
    },
    {
        id: 'T18', category: 'accessibilite', title: 'Contraste élevé',
        scenario: "Vous distinguez mal les couleurs de l'application. Augmentez le contraste.",
        timeoutMs: 60_000,
        check: () => displayPref('contrast') === 'more',
    },
    {
        id: 'T19', category: 'accessibilite', title: 'Trajet sans escalier',
        scenario: "Vous avez mal au genou et vous évitez les escaliers. Allez du local P3-1 au local P4-2 par un chemin sans escalier.",
        timeoutMs: 90_000,
        check: (s) =>
            s.routePrefPmr === true &&
            nodeName(s.startNode) === 'P3-1' &&
            nodeName(s.endNode) === 'P4-2' &&
            (s.activeRouteNodes?.length ?? 0) > 0,
    },

    // ---------------------------------------------------------------
    // Itinéraire
    // ---------------------------------------------------------------
    {
        id: 'T20', category: 'itineraire', title: 'Changer le point de départ',
        scenario: "Votre trajet de P2-1 vers P3-3 est affiché. Finalement, vous êtes au local P2-2. Corrigez votre point de départ.",
        timeoutMs: 75_000,
        setup: { from: 'P2-1', to: 'P3-3', screen: 'preview' },
        check: (s) => s.screen === 'preview' && nodeName(s.startNode) === 'P2-2' && nodeName(s.endNode) === 'P3-3',
    },
    {
        id: 'T21', category: 'itineraire', title: 'Ajouter un arrêt',
        scenario: "Votre trajet de P2-1 vers P3-3 est affiché. Vous voulez d'abord passer par le local P4-4, puis continuer vers P3-3.",
        timeoutMs: 90_000,
        setup: { from: 'P2-1', to: 'P3-3', screen: 'preview' },
        check: (s) => nodeName(s.endNode) === 'P4-4' && nodeName(s.finalNode) === 'P3-3',
    },
    {
        id: 'T22', category: 'itineraire', title: 'Trajet entre deux autres salles',
        scenario: "Vous êtes au local P4-1. Votre rendez-vous est au local P2-3. Trouvez le chemin.",
        timeoutMs: 90_000,
        check: (s) =>
            nodeName(s.startNode) === 'P4-1' &&
            nodeName(s.endNode) === 'P2-3' &&
            (s.activeRouteNodes?.length ?? 0) > 0,
    },

    // ---------------------------------------------------------------
    // Guidage
    // ---------------------------------------------------------------
    {
        id: 'T23', category: 'guidage', title: 'Arrêter le guidage',
        scenario: "Vous suivez le guidage vers P3-3, mais vous venez de croiser la personne que vous cherchiez. Arrêtez le guidage.",
        timeoutMs: 60_000,
        setup: { from: 'P2-1', to: 'P3-3', screen: 'guide', stepIndex: 1 },
        check: (s) => s.screen === 'home',
    },
    {
        id: 'T24', category: 'guidage', title: 'Reprendre un trajet interrompu',
        scenario: "Vous aviez fermé l'application en plein trajet vers P3-3. Reprenez votre trajet là où vous en étiez.",
        timeoutMs: 60_000,
        setup: { from: 'P2-1', to: 'P3-3', screen: 'guide', stepIndex: 2, autoResume: false },
        check: (s) => s.screen === 'guide' && s.stepIndex >= 2,
    },
];

// Seules les tâches actives sont dans la base (enabled: false pour en suspendre une)
export const tasks = definitions.filter((t) => t.enabled !== false);

export const CATEGORIES = ['recherche', 'plan', 'itineraire', 'accessibilite', 'guidage'];

/**
 * Tire au sort UNE tâche par catégorie (5 tâches par participant), puis mélange
 * l'ordre. `random` est injectable pour les tests (retourne un réel dans [0, 1[).
 */
export function drawTasks(random = Math.random) {
    const picked = CATEGORIES.map((cat) => {
        const pool = tasks.filter((t) => t.category === cat);
        return pool[Math.floor(random() * pool.length)];
    }).filter(Boolean);
    for (let i = picked.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [picked[i], picked[j]] = [picked[j], picked[i]];
    }
    return picked.map((t) => t.id);
}

// Textes d'accueil et de fin : le nombre de tâches vient de la liste ci-dessus, pour
// ne rien réécrire quand on en ajoute ou qu'on en suspend une.
const COUNT_WORDS = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
export function taskCountWord() {
    return COUNT_WORDS[CATEGORIES.length];
}
// Estimation à confirmer par le pilote : environ 75 secondes par tâche + 2 minutes de
// questionnaire final. L'accueil annonce ce total, questionnaire compris.
export function taskMinutes() {
    return Math.round(CATEGORIES.length * 1.25 + 2);
}
