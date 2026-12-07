# 10 Formulaire SUS (Google Form)

Brouillon à copier-coller dans un nouveau Google Form. Les 10 énoncés
viennent du SUS (System Usability Scale, Brooke 1986), dans l'ordre et la
traduction française du cours 8WEB101. Les deux questions ouvertes
suivent la recommandation explicite du cours (« Qu'est-ce qui vous a le
plus dérouté ? Qu'est-ce qui vous a le plus plu ? »).

## Paramètres du formulaire

| Paramètre | Valeur |
|---|---|
| Nom | Test d'utilisabilité d'OùQAC – Questionnaire final |
| Description | Court questionnaire de deux minutes. Merci d'avoir participé. Nous testons le site web, pas vous : il n'y a pas de bonne ou mauvaise réponse. |
| Collecter l'adresse courriel | **Désactivé** (le cours insiste : pas de données personnelles) |
| Limiter à 1 réponse | **Désactivé** (sinon il faut un compte Google, friction inutile) |
| Thème | Par défaut, sans logo tiers |

## Q0. Identifiant de session

- **Type** : Texte (réponse courte)
- **Obligatoire** : oui
- **Question** : Identifiant de votre session (affiché sur la page « Merci » du test, format `xxxx-xxxx`)
- **Aide** : Exemple : `5dnj-s6cw`. Si vous ne l'avez pas, laissez un trait.

## Section « Facilité d'utilisation »

Rappel à mettre dans la description de la section :

> Pour chaque énoncé ci-dessous, indiquez à quel point vous êtes d'accord.
> Répondez spontanément, sans trop réfléchir. 3 veut dire « j'hésite ».

Pour chaque énoncé : type **Échelle linéaire** de **1** (étiquette gauche :
« Pas du tout d'accord ») à **5** (étiquette droite : « Tout à fait
d'accord »), obligatoire.

Les 10 énoncés, toujours dans cet ordre (les impairs sont positifs, les
pairs sont négatifs : c'est voulu, pour que la personne ne réponde pas en
pilote automatique) :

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

## Section « Vos impressions »

Deux questions ouvertes (type **Paragraphe**, non obligatoire pour ne pas
bloquer les personnes pressées) :

### Q11

> Qu'est-ce qui vous a le plus **dérouté** dans OùQAC ?

Aide : Un détail, un bouton, un enchaînement, une icône, n'importe quoi.
Même un seul mot nous aide.

### Q12

> Qu'est-ce qui vous a le plus **plu** ?

Aide : Pareil, un détail suffit. Les points positifs comptent autant que
les problèmes.

### Q13 (facultatif)

> Si vous aviez une baguette magique, qu'est-ce que vous changeriez en
> premier ?

Cette question aide à prioriser les recommandations : ce qui ressort
spontanément est souvent ce qui gêne le plus en pratique.

## Section « Un peu de contexte »

Trois questions courtes, **facultatives**, en toute fin :

### Q14

- **Type** : Choix multiple
- **Question** : Avant aujourd'hui, aviez-vous déjà utilisé OùQAC ?
- **Options** : Non, jamais / Une ou deux fois / Régulièrement

### Q15

- **Type** : Choix multiple
- **Question** : Êtes-vous à l'aise avec les cartes numériques en général (Google Maps, Apple Plans, Maps.me) ?
- **Options** : Pas du tout / Un peu / À l'aise / Très à l'aise

### Q16

- **Type** : Choix multiple
- **Question** : Appareil utilisé pour ce test ?
- **Options** : Téléphone / Tablette / Ordinateur

## Après la création

1. Créer le formulaire dans Google Drive (compte équipe, pas personnel).
2. Dans **Paramètres → Réponses** : s'assurer que « Envoyer aux
   participants une copie de leur réponse » est désactivé (pas de collecte
   de courriel).
3. Récupérer le lien court (« Lien → Envoyer → bouton Raccourcir »).
4. Mettre à jour la constante `SUS_FORM_URL` dans
   [`tests-utilisateurs/fin.html`](../../tests-utilisateurs/fin.html) :
   remplacer `https://forms.gle/REMPLACER-PAR-LE-LIEN` par le vrai lien.
5. Ajouter l'URL ici pour référence :

```
Lien du formulaire : (à remplir)
Date de création  : (à remplir)
Réponses          : (à remplir, lien vers l'onglet Réponses)
```

## Rappel : ce qu'on évite

Les erreurs classiques du cours, appliquées au questionnaire :

- **Ne pas** poser de question suggestive type « Trouvez-vous que c'est
  simple ? ». Les énoncés SUS sont équilibrés positif/négatif exprès.
- **Ne pas** ajouter de question qui demande à la personne de deviner ce
  qu'on attend (« Trouvez-vous le site professionnel ? »).
- **Ne pas** multiplier les questions ouvertes. Deux, c'est assez pour
  obtenir des réponses complètes ; au-delà, taux d'abandon qui augmente.
