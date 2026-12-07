/**
 * ====================================================================
 * APPLICATION : OùQAC - Panel Communauté
 * FICHIER : stepGrouper.js
 * RÔLE : Transforme les étapes brutes du routeController en consignes groupées
 * ====================================================================
 * DESCRIPTION :
 * Le routeController génère une étape par nœud (ex. "Avancer jusqu'à P2-C1").
 * Pour le guidage, l'utilisateur veut UNE consigne forte à la fois : les
 * segments successifs d'un même couloir sont regroupés, et un changement
 * d'étage en ascenseur qui dessert plusieurs niveaux donne une seule
 * instruction "Prendre l'ascenseur jusqu'au niveau N".
 *
 * Chaque consigne produite contient :
 *  - kind : "start" | "walk" | "turn" | "stairs" | "elevator" | "door" | "arrive"
 *  - title : texte court pour la carte de guidage
 *  - detail : contexte (repère, segment, niveau)
 *  - fromFloor / toFloor : utile pour les changements d'étage
 *  - rawFromIndex / rawToIndex : plage d'étapes brutes couvertes
 *  - node : le nœud où placer le marqueur
 *  - pathIndex : index du premier chemin couvert
 *  - pathStart / pathEnd : segments RÉELS de l'itinéraire couverts, [pathStart, pathEnd).
 *    Le segment i relie route.nodes[i] à route.nodes[i + 1]. Un virage ou le
 *    départ couvrent 0 segment ; la consigne de marche suivante couvre le couloir.
 *    La progression (progress.js) s'appuie sur ces bornes.
 **/

const RE_TURN_LEFT = /tourner à gauche/i;
const RE_TURN_RIGHT = /tourner à droite/i;
const RE_TURN_BACK = /demi-tour/i;
// Les deux patterns suivants ne doivent matcher que l'instruction GPS
// "Prendre l'ascenseur…" / "Prendre les escaliers…", pas un simple nom de
// nœud qui contient le mot ("Avancer jusqu'à P2-Ascenseur").
const RE_ELEVATOR = /^prendre l'ascenseur/i;
const RE_STAIRS = /^prendre les escaliers/i;
const RE_EXIT = /sortir du b/i;
const RE_ENTER = /entrer dans le b/i;
const RE_LANDMARK = /^avancer jusqu'à (.+)$/i;
const RE_START = /^départ/i;
const RE_ARRIVE = /^arrivée/i;
const RE_LEVEL = /niveau (-?\d+)/i;

function extractFloor(text, fallback) {
    const match = text.match(RE_LEVEL);
    if (match) return match[1];
    return fallback;
}

export function groupSteps(rawSteps, pathCount = null) {
    if (!Array.isArray(rawSteps) || rawSteps.length === 0) return [];

    const grouped = [];
    let walkBuffer = null; // regroupe les "avancer" successifs

    function flushWalk() {
        if (!walkBuffer) return;
        grouped.push(walkBuffer);
        walkBuffer = null;
    }

    for (let i = 0; i < rawSteps.length; i++) {
        const step = rawSteps[i];
        const text = step.text;

        if (RE_START.test(text)) {
            grouped.push({
                kind: 'start',
                title: 'C\'est parti',
                detail: text,
                node: step.node,
                pathIndex: step.pathIndex,
                rawFromIndex: i,
                rawToIndex: i
            });
            continue;
        }

        if (RE_ARRIVE.test(text)) {
            flushWalk();
            grouped.push({
                kind: 'arrive',
                title: 'Arrivée',
                detail: text,
                node: step.node,
                pathIndex: step.pathIndex,
                rawFromIndex: i,
                rawToIndex: i
            });
            continue;
        }

        if (RE_ELEVATOR.test(text)) {
            flushWalk();
            const fromFloor = step.node && step.node.userData ? String(step.node.userData.floor) : null;
            const toFloor = extractFloor(text, fromFloor);
            // Fusion ascenseur consécutif (plusieurs niveaux d'affilée)
            const last = grouped[grouped.length - 1];
            if (last && last.kind === 'elevator' && last.toFloor !== null) {
                last.toFloor = toFloor;
                last.detail = `Prendre l'ascenseur jusqu'au niveau ${toFloor}`;
                last.rawToIndex = i;
                continue;
            }
            grouped.push({
                kind: 'elevator',
                title: `Niveau ${toFloor}`,
                detail: `Prendre l'ascenseur jusqu'au niveau ${toFloor}`,
                fromFloor,
                toFloor,
                node: step.node,
                pathIndex: step.pathIndex,
                rawFromIndex: i,
                rawToIndex: i
            });
            continue;
        }

        if (RE_STAIRS.test(text)) {
            flushWalk();
            const fromFloor = step.node && step.node.userData ? String(step.node.userData.floor) : null;
            const toFloor = extractFloor(text, fromFloor);
            // Escaliers enchaînés sans marche entre deux : une seule consigne
            const lastStairs = grouped[grouped.length - 1];
            if (lastStairs && lastStairs.kind === 'stairs' && lastStairs.toFloor !== null) {
                lastStairs.toFloor = toFloor;
                lastStairs.title = `Niveau ${toFloor}`;
                lastStairs.detail = `Prendre les escaliers jusqu'au niveau ${toFloor}`;
                lastStairs.rawToIndex = i;
                continue;
            }
            grouped.push({
                kind: 'stairs',
                title: `Niveau ${toFloor}`,
                detail: `Prendre les escaliers jusqu'au niveau ${toFloor}`,
                fromFloor,
                toFloor,
                node: step.node,
                pathIndex: step.pathIndex,
                rawFromIndex: i,
                rawToIndex: i
            });
            continue;
        }

        if (RE_EXIT.test(text) || RE_ENTER.test(text)) {
            flushWalk();
            grouped.push({
                kind: 'door',
                title: RE_EXIT.test(text) ? 'Sortir du bâtiment' : 'Entrer dans le bâtiment',
                detail: text,
                node: step.node,
                pathIndex: step.pathIndex,
                rawFromIndex: i,
                rawToIndex: i
            });
            continue;
        }

        if (RE_TURN_LEFT.test(text) || RE_TURN_RIGHT.test(text) || RE_TURN_BACK.test(text)) {
            flushWalk();
            let title;
            if (RE_TURN_LEFT.test(text)) title = 'Tourner à gauche';
            else if (RE_TURN_RIGHT.test(text)) title = 'Tourner à droite';
            else title = 'Faire demi-tour';
            grouped.push({
                kind: 'turn',
                title,
                detail: text,
                node: step.node,
                pathIndex: step.pathIndex,
                rawFromIndex: i,
                rawToIndex: i
            });
            continue;
        }

        // Continuer tout droit ou avancer : on accumule
        const landmark = text.match(RE_LANDMARK);
        const landmarkName = landmark ? landmark[1].trim() : null;

        if (!walkBuffer) {
            walkBuffer = {
                kind: 'walk',
                title: 'Continuer tout droit',
                detail: landmarkName ? `Avancer jusqu'à ${landmarkName}` : 'Continuer tout droit dans le couloir',
                landmark: landmarkName,
                node: step.node,
                pathIndex: step.pathIndex,
                rawFromIndex: i,
                rawToIndex: i
            };
        } else {
            walkBuffer.rawToIndex = i;
            if (landmarkName) {
                walkBuffer.landmark = landmarkName;
                walkBuffer.detail = `Avancer jusqu'à ${landmarkName}`;
            }
        }
    }

    flushWalk();
    assignPathRanges(grouped, rawSteps, pathCount);
    return grouped;
}

// Chaque consigne commence au premier segment de sa première étape brute et
// finit où commence la suivante. L'arrivée est placée après le dernier segment.
function assignPathRanges(grouped, rawSteps, pathCount) {
    const inferredCount = rawSteps.reduce((max, step) => Math.max(max, (step.pathIndex ?? 0) + 1), 0);
    const total = Number.isInteger(pathCount) ? pathCount : inferredCount;
    grouped.forEach(step => {
        step.pathStart = step.kind === 'arrive' ? total : Math.min(rawSteps[step.rawFromIndex].pathIndex ?? 0, total);
    });
    grouped.forEach((step, index) => {
        const next = grouped[index + 1];
        step.pathEnd = next ? Math.max(next.pathStart, step.pathStart) : Math.max(total, step.pathStart);
    });
}

/**
 * Icone FontAwesome à utiliser pour un type de consigne.
 */
export function iconForStep(step) {
    if (!step) return 'fa-person-walking';
    switch (step.kind) {
        case 'start': return 'fa-flag';
        case 'arrive': return 'fa-flag-checkered';
        case 'elevator': return 'fa-elevator';
        case 'stairs': return 'fa-stairs';
        case 'door': return 'fa-door-open';
        case 'turn':
            if (/gauche/i.test(step.title)) return 'fa-arrow-turn-up fa-flip-horizontal';
            if (/droite/i.test(step.title)) return 'fa-arrow-turn-up';
            return 'fa-rotate';
        case 'walk': return 'fa-arrow-up';
        default: return 'fa-person-walking';
    }
}
