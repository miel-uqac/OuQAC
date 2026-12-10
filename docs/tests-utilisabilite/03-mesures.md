# 03 Mesures

Les mesures suivent le cadre ISO 9241-11 et les recommandations du cours :
**efficacité**, **efficience**, **satisfaction**.

## Efficacité : « La tâche est-elle réussie ? »

Pour chaque tâche, on relève l'un des cinq résultats :

| Résultat | Définition |
|---|---|
| Succès | Critère atteint sans difficulté particulière |
| Succès avec difficulté | Critère atteint après plusieurs tentatives ou détours |
| Succès avec aide | Critère atteint seulement après intervention (à éviter, à noter) |
| Échec | Mauvais résultat (mauvaise salle, mauvais mode) |
| Abandon | Timeout dépassé ou personne renonce |

Taux de réussite par tâche :

```
réussite = (nombre de participants ayant obtenu "Succès" ou "Succès avec difficulté")
         ÷ (nombre de participants ayant tenté la tâche)
```

Avec 5 participants, on rapporte **« 4 sur 5 »**, jamais « 80 % » (fausse
précision, cf. cours).

### Limite : « affiché » n'est pas « compris »

Les critères automatiques des tâches d'itinéraire (T19 à T22 par exemple) constatent un **état de
l'application** : le trajet est calculé et affiché, l'option est cochée, le guidage est lancé. Ils ne
prouvent pas que la personne a **compris** le trajet. Dans le rapport, parler de « itinéraire affiché »
et non de « itinéraire compris ». Pour mesurer la compréhension, il faudrait une question posée après la
tâche (par exemple « À quel niveau se trouve votre destination ? ») ou l'observation d'une séance modérée ;
ce n'est pas fait dans ce test non modéré, à cause de sa durée courte.

## Efficience : « Combien d'effort ? »

| Mesure | Comment |
|---|---|
| Temps de la tâche | Chronomètre du runner, du premier affichage du scénario au critère de réussite (ou au timeout) |
| Nombre de clics / taps | Compteur du runner (listener `pointerdown` sur `document`). Seuls les appuis dans l'application comptent : le bouton T et les fenêtres du runner (consigne, résultat, SEQ) sont ignorés. C'est une information, pas une limite : seul le temps est borné par tâche. |
| Relectures de la consigne | Nombre d'ouvertures du bouton « Consigne » pendant la tâche (`recalls`). Beaucoup de relectures = consigne ou interface peu claire. |
| Nature des erreurs | Trace de l'état de l'application toutes les 150 ms (`trace.js`) : changements de départ, d'arrivée et de lieu cherché, activations du mode PMR, changements de niveau, itinéraires calculés puis fermés. Un décompte élevé signale des tâtonnements. L'échantillonnage peut fusionner deux changements très rapprochés : à rapporter comme un ordre de grandeur. Pour le repli modéré, observation manuelle. |

Pour les temps, on calcule la **médiane** sur les tâches **réussies**
seulement (une personne très lente fausse la moyenne).

## Satisfaction

### SEQ (Single Ease Question), après chaque tâche

> « Dans l'ensemble, cette tâche était… »
>
> `Très difficile  1  2  3  4  5  6  7  Très facile`

- Posée juste après le résultat, succès ou échec.
- Repère de la littérature : moyenne autour de **5,5 / 7**. Un SEQ nettement
  en dessous signale une tâche problématique, même réussie.

### SUS (System Usability Scale), une fois en fin de séance

Les 10 énoncés standards de Brooke (1986), notés de 1 (pas du tout d'accord)
à 5 (tout à fait d'accord), toujours dans cet ordre :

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

Calcul du score (0 à 100) pour chaque personne :

- Questions impaires (1, 3, 5, 7, 9) : contribution = `score − 1`
- Questions paires (2, 4, 6, 8, 10) : contribution = `5 − score`
- Somme des 10 contributions (max 40), multipliée par 2,5.

Score du site = **moyenne** des scores individuels.

### Interprétation (Bangor, Kortum, Miller, 2009 ; Sauro)

| Score SUS | Interprétation |
|---|---|
| > 80 | Très bon, le site sera probablement apprécié et recommandé |
| ≈ 70 | Moyen, ça va, mais on peut s'améliorer |
| < 51 | Mauvais, l'utilisabilité doit devenir une priorité rapidement |

Avec 5 participants, le SUS est **indicatif**. On n'écrit pas « OùQAC est
excellent », on écrit « les premiers retours sont encourageants ».

## Question ouverte finale

Une question libre, dans le Google Form, placée après le SUS :

> « Qu'est-ce qui vous a le plus dérouté dans OùQAC ? Qu'est-ce qui vous a le
> plus plu ? »

Sert à recueillir du qualitatif sans pensée à voix haute.

## Ce qui est collecté par personne

Un objet JSON de la forme :

```json
{
  "sessionId": "ab12-cd34",
  "startedAt": "2026-12-12T14:03:12.000Z",
  "finishedAt": "2026-12-12T14:06:48.000Z",
  "userAgent": "…",
  "viewport": { "width": 390, "height": 844 },
  "tasks": [
    {
      "id": "T1",
      "result": "success",
      "durationMs": 48200,
      "clicks": 11,
      "seq": 6,
      "recalls": 0,
      "trace": { "startChanges": 1, "endChanges": 1, "targetChanges": 0,
                 "pmrToggles": 0, "floorChanges": 2,
                 "routesComputed": 1, "routesClosed": 0 }
    },
    { "…": "idem pour T2 à T5" }
  ],
  "comments": null
}
```

Le SUS et les questions ouvertes sont saisis dans `fin.html` et envoyés
dans la même soumission que les mesures ci-dessus (voir
[10-formulaire-sus.md](10-formulaire-sus.md) pour les détails de
l'endpoint).

## Rangement

- Tout est envoyé en une seule soumission par participant vers le récepteur de l'équipe
  (voir [10-formulaire-sus.md](10-formulaire-sus.md)) : mesures auto du
  parcours, SUS et réponses ouvertes dans le même enregistrement.
- Fichier `reponses.jsonl` copié depuis le VPS à l'analyse, classé
  dans `docs/tests-utilisabilite/resultats/` (non versionné).
- Fallback : si l'envoi échoue, le participant télécharge un
  JSON et nous l'envoie par Discord ou courriel.
