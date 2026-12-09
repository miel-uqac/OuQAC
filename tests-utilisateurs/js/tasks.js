/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : tasks.js
 * RÔLE : Déclaration des tâches et de leurs critères de réussite
 * ====================================================================
 *
 * Chaque tâche expose :
 * - id         : identifiant court (T1 à T5)
 * - title      : libellé court pour le bandeau de progression
 * - scenario   : consigne affichée au participant, sans mode d'emploi
 * - timeoutMs  : limite de temps avant abandon automatique
 * - check(s)   : prédicat booléen évalué toutes les 500 ms sur l'objet
 *                `state` de l'application. Retourne true quand la tâche
 *                est accomplie. Les critères sont documentés dans
 *                docs/tests-utilisabilite/02-taches.md.
 *
 * Aucune tâche n'indique où cliquer. Les critères s'appuient sur l'état
 * final observable, pas sur la séquence d'actions.
 */

// state.startNode / endNode / targetNode sont des marqueurs Leaflet (L.Marker)
// dont les métadonnées métier vivent dans .userData (voir communaute/js/state.js
// et main.js:selectLocation). On gère le fallback .name au cas où le stockage
// évoluerait vers un objet nœud brut.
function nodeName(n) {
    return n?.userData?.name ?? n?.name ?? null;
}

const definitions = [
    {
        id: 'T1',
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
        title: 'Localiser une salle',
        scenario: "Vous voulez simplement voir sur le plan où se trouve le local V2-1450.",
        timeoutMs: 60_000,
        check: (s) =>
            nodeName(s.targetNode) === 'V2-1450' &&
            (s.activeRouteNodes?.length ?? 0) === 0,
    },
    {
        id: 'T4',
        title: 'Changer de niveau',
        scenario: "Le plan affiche le niveau 0. Vous voulez consulter le plan du niveau 4.",
        timeoutMs: 45_000,
        // setFloor() stocke le niveau en chaîne ("0" à "4") dans state.currentFloor
        check: (s) => String(s.currentFloor) === '4',
    },
    {
        id: 'T5',
        title: "Passer par l'extérieur",
        scenario: "Il fait très beau. Vous allez du local P2-1 au local V2-1450 et, si c'est possible, vous préférez passer par l'extérieur.",
        timeoutMs: 90_000,
        // SUSPENDUE avec le PWA (feat/PWA) : l'interface n'a plus de choix
        // Intérieur / Extérieur (routePrefEnvironment n'est plus modifié nulle part),
        // la tâche serait impossible à réussir. À remettre à true si le choix revient.
        enabled: false,
        // Le critère mesure le choix « Extérieur » + un itinéraire lancé. Le graphe a
        // 3 chemins extérieurs : « Intérieur » passe par la passerelle, « Extérieur »
        // sort par P1-Sortie-1 et longe la rue jusqu'à V1 (voir 02-taches.md).
        check: (s) =>
            s.routePrefEnvironment === 'outdoor' &&
            nodeName(s.startNode) === 'P2-1' &&
            nodeName(s.endNode) === 'V2-1450' &&
            (s.activeRouteNodes?.length ?? 0) > 0,
    },
];

// Seules les tâches actives sont proposées aux participants
export const tasks = definitions.filter((t) => t.enabled !== false);
