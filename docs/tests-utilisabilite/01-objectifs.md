# 01 Objectifs du test

## Question de conception

Est-ce qu'un étudiant UQAC qui n'a jamais vu OùQAC peut l'utiliser pour trouver
son chemin, sans aide, dans des situations réalistes de campus ?

## Hypothèses testables

Chaque hypothèse peut être réfutée : on sait à l'avance ce qu'on observerait
si elle est fausse.

### H1. Lancer un itinéraire reste accessible aux novices

Au moins 4 personnes sur 5 parviennent à lancer un itinéraire entre deux
salles de pavillons différents **en moins de 90 secondes**, sans aide.

Réfutation : moins de 3 personnes sur 5 y arrivent, ou le temps médian
dépasse 90 secondes.

### H2. L'option PMR est découvrable

Au moins 3 personnes sur 5 activent le mode « fauteuil roulant » sans
aide et vérifient qu'un itinéraire adapté est calculé.

Réfutation : moins de 3 sur 5, ou plusieurs personnes passent plus de 30
secondes à la chercher.

### H3. On peut localiser une salle sans construire un itinéraire

Au moins 4 personnes sur 5 parviennent à centrer la carte sur une salle
donnée (sans préciser de départ) **en moins de 60 secondes**.

Réfutation : moins de 3 sur 5, ou la majorité tente d'abord de créer un
itinéraire sans en avoir besoin (confusion fonctionnalité).

### H4. La satisfaction globale est acceptable

Le score SUS moyen est supérieur ou égal à 68 (seuil « acceptable » de
Bangor et Sauro).

Réfutation : SUS moyen inférieur à 51 (seuil « mauvais »).

## Ce qu'on ne teste pas (hors portée)

- Le panel admin (chantier de validation de graphe en pause).
- L'installation en PWA (vise les visites à distance).
- Le fonctionnement hors ligne (demande plusieurs semaines, cf. cours).
- La précision du guidage GPS en déplacement réel.
- L'accessibilité clavier et lecteur d'écran (sujet distinct, à traiter si
  on ajoute un scénario « public aveugle » plus tard).
