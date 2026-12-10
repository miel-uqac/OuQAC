# 02 Tâches et scénarios

> **Branche PWA (2026-12-09) :** le choix « Type de chemin » (Intérieur, Le plus
> court, Extérieur) est de retour dans l'aperçu, T5 est donc active. L'écran
> d'installation obligatoire du PWA (téléphones) est sauté par le test : il ne fait
> pas partie des tâches. Le message technique de l'appli (« Mise à jour prête... », état hors ligne)
> est lui aussi masqué pendant le test : sur 360 px il recouvrait le bouton « Consigne », et « Mettre à jour »
> rechargerait la page en pleine tâche.

Une base de 24 tâches (T1 à T24), formulées en scénarios (contexte + objectif),
sans jamais indiquer où cliquer. Chaque participant n'en fait que **cinq**,
tirées au sort : une par catégorie, dans un ordre aléatoire (voir « Base de
tâches et tirage » plus bas). Durée visée : environ 8 minutes au total,
questionnaire final compris (estimation à confirmer par le pilote ; l'accueil
la calcule dans `tasks.js`).

Les sections T1 à T8 ci-dessous détaillent les premières tâches ; T9 à T24 sont
résumées dans le tableau de la section « Base de tâches et tirage », leurs
critères étant écrits dans `tasks.js` et vérifiés par `tests/tasks-utilisateurs.test.js`.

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

### Données utilisées (à écrire dans le rapport)

Le graphe de la branche (`graph/graph.json`, 223 nœuds et 237 chemins) reprend
celui de la PR #16 (Nicolas) et y ajoute les éléments extérieurs de l'ancien
graphe : sorties P1 et V1, rue, salles V1-1010 et V1-1260, et les 3 chemins
extérieurs (V1-Ext-Sortie-1 / V1-Rue-1, V1-Rue-1 / P1-Rue-1, P1-Sortie-1 /
P1-Rue-1). Sans eux, choisir « Extérieur » ne change aucun itinéraire (c'est
le cas avec le graphe de la PR #16 seul). Vérifié le 2026-12-07 : de P2-1 à
V2-1450, « Intérieur » passe par la passerelle (aucun chemin extérieur) et
« Extérieur » passe par la rue (3 chemins extérieurs). Le participant voit donc
une vraie différence après son choix.

### Résultats possibles

| Résultat | Condition |
|---|---|
| Succès | « Extérieur » choisi et itinéraire P2-1 vers V2-1450 lancé dans les 90 secondes |
| Succès avec difficulté | Critère atteint après plusieurs bascules (voir `task_T5_trace_*`) |
| Échec | Itinéraire lancé sans choisir « Extérieur » |
| Abandon | Rien après 90 secondes |

Timeout : **90 secondes**. Pondération : 40 s visée.

## T6. Trouver des toilettes (facile)

### Scénario affiché au participant

> Vous avez besoin d'aller aux toilettes. Trouvez des toilettes sur le plan.

### Critère de réussite (automatique)

```
state.targetNode?.userData?.type === "wc"
```

Toute fiche de toilettes ouverte compte. Le PWA propose « Toilettes les plus
proches » dans la recherche (avec « Ascenseur » et « Sortie »). La tâche mesure
si ce raccourci est découvert : voir `task_T6_trace_*` et le temps pour savoir
si la personne a tapé un mot ou ouvert le raccourci. Timeout : **60 secondes**.

## T7. Suivre le guidage jusqu'à l'arrivée (moyen, scénario déjà commencé)

### Scénario affiché au participant

> L'itinéraire de **P2-1** vers **P3-3** est déjà affiché. Lancez le guidage et
> suivez-le étape par étape jusqu'à votre arrivée.

### Critère de réussite (automatique)

```
state.screen === "arrived"
&& state.startNode?.name === "P2-1"
&& state.endNode?.name === "P3-3"
```

Scénario déjà commencé : la page s'ouvre sur l'aperçu du trajet (voir plus bas).
La tâche mesure la partie « guidage » du PWA (étapes, bouton « Je suis
arrivé(e) »), sans refaire la construction de l'itinéraire déjà mesurée par T1.
Timeout : **150 secondes** (le trajet compte 7 à 8 étapes).

## T8. Se repérer pendant un guidage (moyen, scénario déjà commencé)

### Scénario affiché au participant

> Vous suivez le guidage vers **P3-3**, mais vous ne reconnaissez plus les lieux
> autour de vous. Utilisez l'application pour vous repérer.

### Critère de réussite (automatique)

```
state.screen === "lost"
```

Scénario déjà commencé : la page s'ouvre en plein guidage, à l'étape 2 sur 8.
Le bouton « Je me suis perdu » ouvre l'écran du dernier repère confirmé. Il est
visible sous la carte d'étape : la tâche mesure donc si son libellé est compris
dans cette situation. Timeout : **60 secondes**.

## Base de tâches et tirage

| Catégorie | Tâches (critère évalué) |
|---|---|
| Recherche | T3 (fiche de V2-1450), T6 (toilettes), T9 (ascenseur le plus proche), T10 (sortie la plus proche), T11 (fiche de V1-1260) |
| Plan | T4 (niveau 4), T12 (pavillon Sciences Santé), T13 (Sciences Santé niveau 1), T14 (fiche de V2-1450 ouverte), T15 (Sciences Santé niveau 2) |
| Itinéraire | T1 (P2-1 vers P3-3), T5 (extérieur), T20 (changer le départ, déjà commencé), T21 (ajouter un arrêt P4-4, déjà commencé), T22 (P4-1 vers P2-3) |
| Accessibilité | T2 (fauteuil), T16 (texte agrandi), T17 (thème sombre), T18 (contraste élevé), T19 (P3-1 vers P4-2 sans escalier) |
| Guidage | T7 (jusqu'à l'arrivée), T8 (je me suis perdu), T23 (arrêter le guidage), T24 (reprendre un trajet interrompu, sans reprise automatique) |

`drawTasks()` (dans `tasks.js`) tire une tâche par catégorie. Avec N participants,
chaque tâche est vue environ N/5 fois par ses 4 ou 5 concurrentes : à 15 participants,
2 à 4 observations par tâche. **Ne pas calculer de pourcentage par tâche** : rapporter
« x réussites sur n » et analyser surtout par catégorie. Les réglages d'affichage
(T16 à T18) se lisent sur l'élément `<html>` (`data-text`, `data-theme`,
`data-contrast`), pas dans `state`.

Écarté : une tâche « pavillon Alphonse-Desjardins » (le sélecteur y revient seul au
Pavillon Principal après environ une seconde sur ce poste de test ; défaut du PWA signalé).

## Scénarios « déjà commencés »

Certaines situations (guidage en cours) sont longues à atteindre et ne sont pas
ce qu'on veut mesurer. Une tâche peut donc déclarer `setup: { from, to, screen,
stepIndex, autoResume }` dans `tasks.js` (`autoResume: false` retire le marqueur d'onglet : le PWA propose alors « Reprendre » au lieu de reprendre seul, voir T24). Avant la tâche, le runner :

1. vide la mémoire du PWA (trajet, lieux récents, préférences) ;
2. écrit le trajet au format de reprise du PWA (clé `ouqac.session.v1`) et marque
   l'onglet comme déjà ouvert (`ouqac.tab`), ce qui fait reprendre le trajet
   automatiquement (`flow.js`, `shouldAutoResume`) ;
3. recharge la page une fois : elle s'ouvre sur l'aperçu (`screen: 'preview'`) ou
   en guidage (`screen: 'guide'`, à l'étape `stepIndex`).

Quand la tâche précédente est terminée, le scénario suivant est préparé dans le
même rechargement. Limite : le scénario dépend du format de reprise du PWA
(`persistence.js`, version 1) ; `tests/tasks-utilisateurs.test.js` vérifie les
salles utilisées, pas ce format.

## Entre chaque tâche

- Le participant ne reçoit **ni « Bravo » ni « Échec »** avant la note : cela
  influencerait son jugement de difficulté. Un titre neutre (« Tâche terminée »,
  « Temps écoulé », « Tâche passée ») précède directement la question SEQ, sans
  note présélectionnée. Le résultat technique est enregistré dans les mesures.
- En **mode pilote** (`?pilote=1`), l'écran « Tâche validée / Temps écoulé » est
  conservé pour vérifier que la tâche s'est bien validée.
- SEQ posé juste après la tâche (succès, temps écoulé ou abandon), cf. [03-mesures.md](03-mesures.md).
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
- [ ] Les 24 tâches sont réalisables à la souris et au tactile.
- [ ] Un test pilote a été réalisé avec un coéquipier (cf. [05-script-accueil.md](05-script-accueil.md)).
