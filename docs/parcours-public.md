# Parcours public : règles de guidage et de navigation

Troisième passe sur la PWA publique (`communaute/`).

## Texte de marche
- Une consigne principale par étape (`title`), une seconde ligne facultative (`detail`) : repère reconnaissable, changement de niveau ou précision utile. Pas de répétition entre les deux.
- Les identifiants techniques (P2-C2, V1-Ext-Sortie-1) ne sont jamais affichés. `shared/js/places.js` fournit `publicLabel` et `publicPhrase` : numéro de salle réel, ou type de lieu fiable (entrée, sortie, passerelle, ascenseur, escalier).
- Changement de niveau : titre, détail, pictogramme (nom accessible compris) et bouton disent tous le niveau final, y compris pour deux niveaux d'ascenseur ou d'escalier enchaînés.
- Au changement de niveau, le pied fixe affiche « Je suis au niveau X » à la place de « Étape suivante » ; « Étape précédente » reste disponible.

## Trajet préservé
- « Je me suis perdu » puis « Choisir un autre départ » ne remplace rien tant qu'un nouveau départ n'est pas choisi : `state.previousTrip` garde départ, étape et préférence « sans escalier », et la session enregistrée reste celle du guidage (`getPersistedScreen`).
- Le nouveau départ recalcule vers la même destination avec la même préférence. Si le calcul échoue ou si Retour est utilisé, « Reprendre le trajet précédent » rétablit l'étape confirmée.
- Départ identique à la destination : « Tu es déjà à destination », « Terminer » en action principale, changement de départ en secondaire.

## Retour
- Une entrée d'historique est ajoutée dès qu'un écran autre que l'accueil s'ouvre ; Retour de la fiche et Retour du navigateur passent par le même chemin (`getPopAction`). Pendant le guidage, Retour du navigateur ne quitte pas la page.
- La racine du site redirige vers `communaute/` en conservant `?depuis=` / `?vers=`. `/admin/` reste accessible directement.

## Chargement
- `loadGraphData` renvoie un booléen et repart de zéro à chaque tentative. `boot()` (lien direct, trajet enregistré) ne s'exécute qu'une fois les données chargées, y compris après « Réessayer ».
- Le rechargement d'un lien direct pendant un guidage de la même session reprend le trajet en cours.

## Accessibilité
- Zone `role="status"` annonçant chaque étape ; le titre du nouvel écran prend le focus.
- Menus pavillon et niveau : Entrée ouvre et place le focus, flèches, Début, Fin, Échap (focus rendu au bouton).
