/**
 * ====================================================================
 * OùQAC - Runner de tests d'utilisabilité
 * FICHIER : sus.js
 * RÔLE : Énoncés du System Usability Scale et calcul du score
 * ====================================================================
 *
 * Les 10 énoncés sont ceux du cours 8WEB101 (traduction française
 * standard, Brooke 1986). L'ordre est volontairement strict et alterne
 * positif / négatif : c'est ce qui rend le SUS robuste au biais
 * d'acquiescement.
 *
 * Calcul (Brooke) :
 *   - questions impaires (1, 3, 5, 7, 9) : contribution = score - 1
 *   - questions paires   (2, 4, 6, 8, 10) : contribution = 5 - score
 *   - somme (max 40) multipliée par 2,5 → score sur 100
 */

export const SUS_STATEMENTS = [
    'Je voudrais utiliser ce site fréquemment.',
    'Ce site est inutilement complexe.',
    'Ce site est facile à utiliser.',
    "J'aurais besoin du soutien d'une personne technicienne pour être capable d'utiliser ce site.",
    'Les différentes fonctionnalités de ce site sont bien intégrées.',
    'Il y a trop d’incohérences dans ce site.',
    'La plupart des gens apprendront à utiliser ce site très rapidement.',
    'Ce site est très lourd à utiliser.',
    'Je me suis senti·e très en confiance en utilisant ce site.',
    "J'ai eu besoin d'apprendre beaucoup de choses avant de pouvoir utiliser ce site.",
];

export const SUS_SCALE_LABELS = {
    left: "Pas du tout d'accord",
    right: "Tout à fait d'accord",
};

/**
 * Calcule le score SUS (0 à 100) à partir d'un tableau de 10 réponses (1 à 5).
 * Retourne null si une réponse manque ou est hors bornes.
 */
export function calculateSusScore(answers) {
    if (!Array.isArray(answers) || answers.length !== 10) return null;
    let sum = 0;
    for (let i = 0; i < 10; i++) {
        const score = Number(answers[i]);
        if (!Number.isInteger(score) || score < 1 || score > 5) return null;
        // i = 0 → question 1 (impaire), i = 1 → question 2 (paire), etc.
        const contribution = (i % 2 === 0) ? score - 1 : 5 - score;
        sum += contribution;
    }
    return sum * 2.5;
}

/**
 * Traduction du score en catégorie (d'après Bangor/Sauro, reprise dans
 * docs/tests-utilisabilite/03-mesures.md).
 */
export function susInterpretation(score) {
    if (score == null) return null;
    if (score > 80) return 'Très bon';
    if (score >= 68) return 'Acceptable';
    if (score >= 51) return 'Moyen';
    return 'Mauvais';
}
