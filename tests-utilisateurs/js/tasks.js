/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : tasks.js
 * RÔLE : Déclaration des tâches et de leurs critères de réussite
 * ====================================================================
 *
 * Chaque tâche expose :
 * - id         : identifiant court (T1, T2, T3)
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

export const tasks = [
    {
        id: 'T1',
        title: 'Trajet entre deux salles',
        scenario: "Vous venez d'arriver et vous êtes dans le local P1-1. Votre prochain cours a lieu au local P2-3. Trouvez le chemin pour vous y rendre.",
        timeoutMs: 90_000,
        check: (s) =>
            nodeName(s.startNode) === 'P1-1' &&
            nodeName(s.endNode) === 'P2-3' &&
            (s.activeRouteNodes?.length ?? 0) > 0,
    },
    {
        id: 'T2',
        title: 'Trajet en fauteuil roulant',
        scenario: "Votre ami arrive en fauteuil roulant et doit se rendre du local V1-1010 au local P2-3. Trouvez-lui un chemin adapté.",
        timeoutMs: 90_000,
        check: (s) =>
            s.routePrefPmr === true &&
            nodeName(s.startNode) === 'V1-1010' &&
            nodeName(s.endNode) === 'P2-3' &&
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
];
