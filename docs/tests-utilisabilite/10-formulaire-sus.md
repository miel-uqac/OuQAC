# 10 Questionnaire final (SUS + ouvertes)

Le questionnaire final est **intégré dans l'application**, pas dans un
Google Form. La page `tests-utilisateurs/fin.html` affiche les 10
énoncés SUS, quelques questions ouvertes et trois questions facultatives de
contexte, puis envoie l'ensemble à **Formspree** (endpoint HTTPS
gratuit, dashboard web + notification email).

Ce fichier documente le contenu du questionnaire et la configuration de
l'envoi. Les énoncés eux-mêmes vivent dans
[`tests-utilisateurs/js/sus.js`](../../tests-utilisateurs/js/sus.js) ;
le rendu du formulaire est fait par
[`tests-utilisateurs/js/fin.js`](../../tests-utilisateurs/js/fin.js).

## Pourquoi pas Google Form

- **Moins de friction côté participant** : pas de redirection hors
  domaine, pas de champ à recopier (le sessionId est injecté
  automatiquement), moins d'abandon entre le parcours et le
  questionnaire.
- **Corrélation automatique** : les mesures du parcours (temps, clics,
  SEQ par tâche) sont envoyées dans la même soumission que les
  réponses SUS, dans un seul enregistrement.
- **Pas de compte Google côté participant** : l'équipe garde la main
  sur ses propres données, sans passer par un formulaire tiers.

## Endpoint Formspree

| Paramètre | Valeur |
|---|---|
| URL | `https://formspree.io/f/manrkadb` |
| Compte propriétaire | équipe OùQAC (voir avec Malo) |
| Plan | Gratuit (50 soumissions / mois) |
| Format envoyé | JSON applicatif (`Content-Type: application/json`) |

La constante `FORMSPREE_ENDPOINT` est en haut de
[`tests-utilisateurs/js/fin.js`](../../tests-utilisateurs/js/fin.js).
Pour basculer sur un autre endpoint (compte différent, Netlify Forms,
Supabase, backend maison), il suffit de changer cette ligne.

### Que reçoit le dashboard Formspree

Chaque soumission arrive avec les champs suivants, à plat (visibles
comme colonnes dans Formspree) :

- Identité : `sessionId`, `startedAt`, `finishedAt`, `userAgent`,
  `viewport`, `consentMode`, `tasksOrder`.
- Pour chaque tâche : `task_T1_result`, `task_T1_time_s`,
  `task_T1_clicks`, `task_T1_seq`, `task_T1_recalls` et les compteurs de
  trace `task_T1_trace_startChanges`, `_endChanges`, `_targetChanges`,
  `_pmrToggles`, `_floorChanges`, `_routesComputed`, `_routesClosed`
  (idem T2 à T5).
- Score SUS : `susScore` (0 à 100), `susInterpretation` (Très bon /
  Acceptable / Moyen / Mauvais).
- 10 réponses SUS : `sus1` à `sus10` (chacune un entier 1 à 5).
- Questions ouvertes : `q_deroute`, `q_plu`, `q_boutons` (bouton ou
  fonction essayé sans effet), `q_magique`.
- `pilote` : `oui` si la session a été lancée avec
  `tests-utilisateurs/?pilote=1` (essai de l'équipe, démo). L'objet du
  courriel Formspree commence alors par `[PILOTE]`. **À filtrer avant toute
  analyse.** Sans ce paramètre : `non`.
- Un envoi réussi est mémorisé dans la session : recharger `fin.html`
  affiche le merci au lieu du formulaire (pas de double envoi).
- Contexte : `ctx_previous_use`, `ctx_map_skill`, `ctx_device`.
- Archive complète JSON : `rawJson` (contient toute la session brute).

## Contenu du questionnaire

### Les 10 énoncés SUS

Toujours dans l'ordre d'origine du cours, pour que le calcul standard
s'applique :

1. Je voudrais utiliser ce site fréquemment.
2. Ce site est inutilement complexe.
3. Ce site est facile à utiliser.
4. J'aurais besoin du soutien d'une personne technicienne pour être capable d'utiliser ce site.
5. Les différentes fonctionnalités de ce site sont bien intégrées.
6. Il y a trop d'incohérences dans ce site.
7. La plupart des gens apprendront à utiliser ce site très rapidement.
8. Ce site est très lourd à utiliser.
9. Je me suis senti·e très en confiance en utilisant ce site.
10. J'ai eu besoin d'apprendre beaucoup de choses avant de pouvoir utiliser ce site.

Échelle de 1 (« Pas du tout d'accord ») à 5 (« Tout à fait d'accord »).
Calcul dans `calculateSusScore` de
[`tests-utilisateurs/js/sus.js`](../../tests-utilisateurs/js/sus.js).

### Questions ouvertes

- Qu'est-ce qui vous a le plus **dérouté** dans OùQAC ?
- Qu'est-ce qui vous a le plus **plu** ?
- (facultatif) Si vous aviez une baguette magique, qu'est-ce que vous
  changeriez en premier ?

### Contexte (toutes facultatives)

- Avant aujourd'hui, aviez-vous déjà utilisé OùQAC ? _(Non jamais / Une
  ou deux fois / Régulièrement)_
- Êtes-vous à l'aise avec les cartes numériques en général ? _(Pas du
  tout / Un peu / À l'aise / Très à l'aise)_
- Appareil utilisé pour ce test ? _(Téléphone / Tablette / Ordinateur)_

## Fallback si l'envoi échoue

Si le POST vers Formspree échoue (coupure réseau, quota dépassé,
compte désactivé), la page affiche un message d'erreur et laisse le
participant télécharger ses réponses en JSON pour nous les transmettre
à la main. La session reste intacte en `localStorage`.

## Rappel : ce qu'on évite

Les erreurs classiques du cours, appliquées au questionnaire :

- **Ne pas** poser de question suggestive type « Trouvez-vous que c'est
  simple ? ». Les énoncés SUS sont équilibrés positif/négatif exprès
  pour éviter les réponses en pilote automatique.
- **Ne pas** multiplier les questions ouvertes. Deux suffisent pour
  obtenir des réponses complètes ; au-delà, le taux d'abandon monte.
- **Ne pas** demander de données personnelles (nom, courriel). Le
  sessionId anonyme est la seule clé de corrélation.
