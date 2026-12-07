/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : flow.js
 * RÔLE : Règles de navigation de l'écran public (sans DOM ni Leaflet)
 * ====================================================================
 * * DESCRIPTION :
 * Regroupe les décisions qui ne dépendent pas de l'affichage, pour les tester
 * avec Node (tests/flow.test.js) :
 * - ce que fait un toucher sur une salle de la carte selon l'écran en cours ;
 * - où mène "Retour" depuis chaque écran ;
 * - le contenu de l'état "Je me suis perdu" (repère confirmé, jamais une
 *   position GPS) ;
 * - le choix d'un nouveau départ, qui garde la destination et les préférences.
 **/

// Écrans de la fiche basse
export const SCREENS = ['home', 'place', 'origin', 'preview', 'guide', 'lost', 'arrived'];

/**
 * Toucher sur une salle de la carte :
 * - exploration (home, place) : ouvre la fiche de la salle ;
 * - "D'où pars-tu ?" : choisit le départ, la destination reste ;
 * - aperçu, guidage, repère, arrivée : ignoré, un toucher accidentel ne doit pas remplacer le trajet.
 */
export function getMapTapAction(screen) {
    if (screen === 'home' || screen === 'place') return 'open-place';
    if (screen === 'origin') return 'choose-origin';
    return 'ignore';
}

/**
 * Écran atteint par "Retour".
 * originMode précise d'où l'on est venu dans "D'où pars-tu ?" :
 * 'new' (depuis la fiche), 'change' (depuis l'aperçu), 'lost' (depuis "Je me suis perdu").
 */
export function getBackTarget(screen, originMode = 'new') {
    switch (screen) {
        case 'place': return 'home';
        case 'origin':
            if (originMode === 'change') return 'preview';
            if (originMode === 'lost') return 'lost';
            return 'place';
        case 'preview': return 'place';
        case 'lost': return 'guide';
        default: return null;
    }
}

/**
 * "Je me suis perdu" : sur quel repère recentrer et que conserver.
 * Rien n'est modifié ici : l'itinéraire, la destination, les préférences et la
 * progression restent tels quels tant qu'un nouveau départ n'est pas confirmé.
 * `confirmedNodeIndex` vient de progress.getConfirmedNodeIndex.
 */
export function describeLostState({ routeNodeIds, confirmedNodeIndex, stepIndex, destinationId, noStairs }) {
    const index = Math.min(Math.max(confirmedNodeIndex, 0), routeNodeIds.length - 1);
    return {
        landmarkNodeId: routeNodeIds[index],
        isStart: index === 0,
        keep: { routeNodeIds, stepIndex, destinationId, noStairs }
    };
}

/**
 * Choix d'un nouveau départ : seul le départ change. La destination et la
 * préférence sont reprises telles quelles, la progression repart à zéro.
 */
export function applyNewOrigin(session, originId) {
    return {
        ...session,
        originId,
        stepIndex: 0
    };
}

/**
 * Faut-il reprendre sans rien demander ? Oui après un simple rechargement ou un
 * verrouillage (même session du navigateur), non après une fermeture complète :
 * on propose alors de reprendre ou de terminer.
 */
export function shouldAutoResume({ hasSavedTrip, sameBrowserSession }) {
    return Boolean(hasSavedTrip && sameBrowserSession);
}
