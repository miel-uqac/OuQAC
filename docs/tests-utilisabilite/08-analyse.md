# 08 Analyse

À remplir **après** les tests. Ce fichier est le brouillon de travail avant
de rédiger le rapport final ([09-rapport.md](09-rapport.md)).

## Procédure : des réponses reçues au rapport

Chaque participant envoie **une soumission** au récepteur de l'équipe
(`/api/reponse`, voir [10-formulaire-sus.md](10-formulaire-sus.md)) à la fin du questionnaire. Les mesures sont
déjà « à plat » : `task_T9_result`, `task_T9_time_s`, `task_T9_clicks`, `task_T9_seq`,
`task_T9_recalls`, `task_T9_trace_*`, `sus1` à `sus10`, `susScore`, les réponses
ouvertes `q_*` et le contexte `ctx_*` (liste complète dans `fin.js`, fonction
`buildPayload`). Le champ `rawJson` garde la session complète en archive.

1. **Récupérer** le fichier des réponses sur le VPS :
   `scp <utilisateur>@<ip-du-vps>:testouqac-collecte/data/reponses.jsonl docs/tests-utilisabilite/resultats/`.
   Le dossier est `docs/tests-utilisabilite/resultats/` **non versionné** :
   ne jamais commiter de réponses.
2. **Générer le brouillon** :

   ```bash
   npm run analyse -- docs/tests-utilisabilite/resultats/reponses.jsonl docs/tests-utilisabilite/resultats/brouillon.md
   ```

   Sans second argument, le rapport s'affiche dans le terminal. Le script ne
   nécessite aucun paquet : il lit le JSONL (ou un CSV / JSON), écarte les **pilotes** (`pilote = oui`,
   session lancée avec `?pilote=1`) et les **doublons** (même `sessionId`, dernier envoi gardé),
   puis calcule le tableau ci-dessous (`scripts/lib/analyse-resultats.mjs`, testé par
   `tests/analyse-resultats.test.js`).
3. **Contrôler** : le nombre de participants retenus doit correspondre au nombre de
   personnes réellement testées. Un écart signale un pilote non marqué ou un envoi
   manquant (dans ce cas, le participant a téléchargé un JSON de secours : l'ajouter à la main).
4. **Remplir** ce document avec le brouillon, puis le rapport ([09-rapport.md](09-rapport.md)).

### Ce que le script calcule

| Sortie | Règle |
|---|---|
| Réussite d'une tâche | « x sur n » : `success` sur les participants à qui la tâche a été tirée |
| Temps écoulé / passée | `timeout` (limite atteinte) et `abandon` (bouton « Passer ») |
| Temps et clics médians | tâches **réussies** seulement |
| SEQ médian | toutes les tâches tirées, réussies ou non |
| Par catégorie | somme des tâches de la catégorie (recherche, plan, itinéraire, accessibilité, guidage) |
| SUS | recalculé depuis `sus1`..`sus10` (impairs `v-1`, pairs `5-v`, somme x 2,5) ; sinon `susScore` |
| Réponses ouvertes | listées par participant, **à coder à la main** |

### Précautions de lecture

- Chaque personne ne fait que 5 tâches sur 24 : à 15 participants, une tâche n'a que
  2 à 4 observations. **Pas de pourcentage par tâche** ; lire surtout les catégories.
- Les résultats automatiques sont `success`, `timeout` ou `abandon`. « Succès avec difficulté »
  ou « avec aide » (voir [03-mesures.md](03-mesures.md)) ne viennent que de l'observation
  manuelle (grille 07), pas de l'export.
- Écarter les sessions d'avant le changement de protocole du 9 décembre 2026 (échelle SEQ
  neutre, plus de « Bravo », cinq tâches au lieu de huit).
- Lancer d'abord le script sur les premières réponses réelles et vérifier les nombres à la main.

## Vue d'ensemble

| Mesure | Valeur | Note |
|---|---|---|
| Nombre de participants | | |
| Dont participants hors équipe | | |
| Taux de réussite global | | sur toutes les tâches |
| Score SUS moyen | | sur /100 |

## Résultats par tâche

Coller ici le tableau « Par tâche » et « Par catégorie » du brouillon généré
(`npm run analyse`), puis ajouter à la main les nuances de la grille 07
(succès avec difficulté, avec aide).

Avec peu d'observations, on rapporte en « 2 sur 3 », pas en pourcentage.

## Observations récurrentes

Liste des constats qui reviennent chez plus d'une personne, avec les
preuves (temps, clics, citations).

- Constat 1 : (à remplir)
  - Vu chez : P1, P3, P5
  - Preuves : …
  - Citations : …

## Problèmes détectés et priorisation

| # | Problème | Sévérité | Impact | Fréquence | Persistance |
|---|---|---|---|---|---|
| 1 | | | | | |

Sévérité (cours) :
- **Critique** : empêche d'accomplir la tâche
- **Sérieux** : frustre plusieurs personnes, risque d'abandon
- **Mineur** : ennuie, mais contournable

Un problème **bloquant et fréquent** est critique. Un problème **rare et
contournable** est mineur.

## Hypothèses validées / réfutées

Rappel des hypothèses de [01-objectifs.md](01-objectifs.md) :

| Hypothèse | Verdict | Preuve |
|---|---|---|
| H1 Lancer un itinéraire reste accessible aux novices | | |
| H2 L'option PMR est découvrable | | |
| H3 Localiser une salle sans itinéraire | | |
| H4 Satisfaction globale acceptable (SUS ≥ 68) | | |

## Points positifs à conserver

Le cours insiste : un rapport ne contient pas que des problèmes. Noter
aussi ce qui a bien fonctionné et qu'il faut préserver dans les futures
itérations.

- Point positif 1 : (à remplir)
