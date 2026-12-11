# 07 Grille d'observation

Pour les tests modérés en présence (séance de démonstration et test
accéléré du professeur), on tient une grille papier (ou un simple
tableur) en parallèle du runner. Le runner mesure le temps et les clics
automatiquement ; la grille note ce qu'on **voit** et ce qu'on **entend**.

Une grille par participant.

## En-tête

```
Participant : P1 (ou pseudonyme court)
Date, heure : 2026-12-08, 10h30
Mode : modéré en présence
Appareil : iPhone 14 / Chrome / 390x844
Observateur : Malo
Modérateur : Noé
```

## Tableau à remplir pendant le test

| Tâche | Résultat | Temps (s) | Clics | Erreurs (nature) | Citations / observations | SEQ (1-7) |
|---|---|---|---|---|---|---|
| T1 | | | | | | |
| T2 | | | | | | |
| T3 | | | | | | |
| T4 | | | | | | |
| T5 | | | | | | |

Types de résultat :
- S : Succès
- SD : Succès avec difficulté
- SA : Succès avec aide (à éviter, à noter)
- E : Échec
- A : Abandon

Types d'erreur à noter (liste non limitative, à enrichir en test pilote) :
- cherche dans la mauvaise zone
- clique sur un élément non cliquable
- clique à côté de la cible
- active la mauvaise option (PMR, extérieur)
- ne trouve pas comment revenir en arrière
- confond itinéraire et recherche

## Notes libres

Zone en bas de la grille pour les citations textuelles et observations qui
ne rentrent dans aucune colonne.

Exemples (du cours) :
- « Je m'attendais à trouver ça sur la page de Landry »
- Hésite 5 s devant l'icône du menu, murmure « c'est quoi ça ? »
- Visage frustré après le deuxième clic raté

Ces citations sont l'**or** du rapport : elles transforment « clic au
mauvais endroit » en « clic au mauvais endroit **parce que la personne
croyait que l'icône voulait dire X** ».

## Après le test

- Noter la réponse à la question ouverte finale (« ce qui a dérouté / ce
  qui a plu »).
- Vérifier que le JSON des mesures auto a bien été téléchargé.
- Si enregistrement d'écran : arrêter, nommer le fichier avec l'ID du
  participant, le ranger dans `docs/tests-utilisabilite/enregistrements/`
  (ce dossier est hors versionnement).

## Fiabilité

- Deux personnes relisent chaque grille à la fin de la journée pour
  détecter les biais de confirmation (« on note ce qui confirme ce qu'on
  attend »).
- Les faits sont notés **avant** l'interprétation : d'abord « clique 3 fois
  sur zone X », ensuite seulement « cherchait apparemment le bouton
  d'itinéraire ».
