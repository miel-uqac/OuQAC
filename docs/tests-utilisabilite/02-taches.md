# 02 Tâches et scénarios

Cinq tâches, formulées en scénarios (contexte + objectif), sans jamais
indiquer où cliquer. L'ordre est randomisé entre participants pour éviter
l'effet d'apprentissage sur la première tâche. Durée visée : environ 5
minutes au total.

Les critères de réussite sont évalués en observant l'objet `state` du module
`communaute/js/state.js`. Aucune modification du code métier n'est
nécessaire : le runner lit l'état en continu.

## T1. Itinéraire entre deux salles de deux niveaux (facile)

### Scénario affiché au participant

> Vous venez d'arriver à l'UQAC et vous êtes dans le local **P2-1**. Votre
> prochain cours a lieu au local **P3-3**. Trouvez le chemin pour vous
> rendre à votre cours.

### Critère de réussite (automatique)

```
state.startNode?.name === "P2-1"
&& state.endNode?.name === "P3-3"
&& state.activeRouteNodes.length > 0
```

### Résultats possibles

| Résultat | Condition |
|---|---|
| Succès | Critère rempli dans les 90 secondes |
| Succès avec difficulté | Critère rempli, mais plus de 2 tentatives avant |
| Échec | Un itinéraire est lancé mais pas entre `P2-1` et `P3-3` |
| Abandon | Rien après 90 secondes, ou la personne annonce renoncer |

Timeout : **90 secondes**. Pondération dans le total : 1 min visée.

## T2. Itinéraire adapté à un fauteuil roulant (moyen)

### Scénario affiché au participant

> Votre ami arrive en fauteuil roulant et doit se rendre du local **P2-2**
> au local **P4-4**. Trouvez un chemin qui lui convient.

### Critère de réussite (automatique)

```
state.routePrefPmr === true
&& state.startNode?.name === "P2-2"
&& state.endNode?.name === "P4-4"
&& state.activeRouteNodes.length > 0
```

### Résultats possibles

| Résultat | Condition |
|---|---|
| Succès | Critère rempli dans les 90 secondes |
| Succès partiel | Itinéraire correct mais PMR non activé (à noter) |
| Échec | Mauvaises salles |
| Abandon | Rien après 90 secondes |

Timeout : **90 secondes**. Pondération : 1 min 20 visée.

## T3. Localiser une salle sans construire d'itinéraire (plus dur)

### Scénario affiché au participant

> Vous voulez simplement voir sur le plan où se trouve le local **V2-1450**.

### Critère de réussite (automatique)

```
state.targetNode?.name === "V2-1450"
&& state.activeRouteNodes.length === 0
```

La deuxième condition distingue bien la fonctionnalité **recherche** de la
fonctionnalité **itinéraire**, qui est un confusion possible.

### Résultats possibles

| Résultat | Condition |
|---|---|
| Succès | Critère rempli dans les 60 secondes |
| Succès avec itinéraire | Le local est bien localisé mais via la création d'un itinéraire (observable : `state.activeRouteNodes.length > 0`). À noter comme indice d'un problème de découvrabilité de la recherche. |
| Échec | Un autre local est centré |
| Abandon | Rien après 60 secondes |

Timeout : **60 secondes**. Pondération : 40 s visée.

## T4. Changer de niveau (facile)

### Scénario affiché au participant

> Le plan affiche le niveau 0. Vous voulez consulter le plan du
> **niveau 4**.

### Critère de réussite (automatique)

```
String(state.currentFloor) === "4"
```

Le niveau affiché est réinitialisé à « 0 » avant la tâche (rechargement de
la page), donc le critère n'est jamais rempli au départ. Le vocabulaire est
celui de l'application et de l'équipe (« niveau », cf.
`docs/convention-niveaux.md`). À observer : le sélecteur (bouton « Changer
de niveau ») propose aussi les niveaux 5 à 7, qui n'ont pas de plan.

### Résultats possibles

| Résultat | Condition |
|---|---|
| Succès | Niveau 4 affiché dans les 45 secondes |
| Échec | Un autre niveau est affiché |
| Abandon | Rien après 45 secondes |

Timeout : **45 secondes**. Pondération : 15 s visée.

## T5. Passer par l'extérieur (moyen)

### Scénario affiché au participant

> Il fait très beau. Vous allez du local **P2-1** au local **V2-1450** et,
> si c'est possible, vous préférez passer par l'extérieur.

### Critère de réussite (automatique)

```
state.routePrefEnvironment === "outdoor"
&& state.startNode?.name === "P2-1"
&& state.endNode?.name === "V2-1450"
&& state.activeRouteNodes.length > 0
```

La consigne ne nomme pas le bouton (« Extérieur » est une icône de météo
dans le panneau Itinéraire, à côté de l'icône de maison pour « Intérieur »).
La tâche mesure donc la découvrabilité de ce choix.

### Limite connue des données (à écrire dans le rapport)

Le graphe actuel (`graph/graph.json` après la PR #14) ne contient **aucun
chemin extérieur** : les 67 chemins sont de type `indoor`. Avant #14, il y en
avait 3 (V1-Ext-Sortie-1 / V1-Rue-1, V1-Rue-1 / P1-Rue-1, P1-Sortie-1 /
P1-Rue-1). Conséquence : choisir « Extérieur » ne change aucun itinéraire,
la tâche peut être « réussie » sans que la personne voie la moindre
différence. Les commentaires et le SEQ de cette tâche sont à lire avec cette
réserve. Pistes : ajouter des chemins extérieurs au graphe, ou griser le choix
tant qu'il n'a pas d'effet.

### Résultats possibles

| Résultat | Condition |
|---|---|
| Succès | « Extérieur » choisi et itinéraire P2-1 vers V2-1450 lancé dans les 90 secondes |
| Succès avec difficulté | Critère atteint après plusieurs bascules (voir `task_T5_trace_*`) |
| Échec | Itinéraire lancé sans choisir « Extérieur » |
| Abandon | Rien après 90 secondes |

Timeout : **90 secondes**. Pondération : 40 s visée.

## Entre chaque tâche

- Message neutre : « Merci. Tâche suivante. »
- SEQ posé juste après le résultat (succès ou échec), cf. [03-mesures.md](03-mesures.md).
- L'état de l'application est **réinitialisé** entre deux tâches (rechargement
  léger du runner, pas de l'application) pour que le participant reparte d'une
  page propre.

## Après la dernière tâche

Un lien vers un questionnaire SUS (10 questions, Google Form) est affiché,
ainsi qu'un bouton pour télécharger ses propres mesures (JSON) en cas de
besoin.

## Vérifications avant de lancer les tests

- [ ] Les noms `P2-1`, `P3-3`, `P2-2`, `P4-4`, `V2-1450` existent dans
      `graph/graph.json` (vérifié le 2026-12-07, trajets existants y compris en PMR).
- [ ] Les cinq tâches sont réalisables à la souris et au tactile.
- [ ] Un test pilote a été réalisé avec un coéquipier (cf. [05-script-accueil.md](05-script-accueil.md)).
