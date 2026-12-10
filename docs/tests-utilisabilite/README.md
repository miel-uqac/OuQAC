# Tests d'utilisabilité et d'expérience

Préparation, protocole et résultats des tests utilisateurs d'OùQAC pour le cours
8WEB101 (séance « Tests d'utilisabilité et d'expérience »).

## Démarche

On veut vérifier si des étudiants UQAC qui n'ont jamais vu le site parviennent
à accomplir cinq tâches réalistes (tirées parmi 24) sur le panel communauté, sans aide, en
environ huit minutes au total, et s'ils trouvent l'expérience satisfaisante.

La méthode retenue est un **test à distance non modéré** : le participant
ouvre une URL sur son téléphone ou un ordinateur, l'application lui donne
une tâche à la fois, détecte seule la réussite, puis enchaîne jusqu'au
questionnaire final. Un repli **modéré** (en présence) est prévu pour la
séance de démonstration et le passage du professeur (5 minutes maximum).

Cette méthode privilégie la quantité (plus de personnes, plus vite) mais
ne permet pas la pensée à voix haute ni les relances. On compense avec un
questionnaire post-test court et une question ouverte.

## Contenu du dossier

| Fichier | Contenu |
|---|---|
| [01-objectifs.md](01-objectifs.md) | Hypothèses testables et questions de conception |
| [02-taches.md](02-taches.md) | La base de 24 scénarios, le tirage et les critères de réussite |
| [03-mesures.md](03-mesures.md) | Efficacité, efficience, SEQ, SUS |
| [04-consentement.md](04-consentement.md) | Formulaire de consentement (à créer) |
| [05-script-accueil.md](05-script-accueil.md) | Ce qu'on dit avant / après le test (à créer) |
| [06-recrutement.md](06-recrutement.md) | Qui, combien, comment (à créer) |
| [07-grille-observation.md](07-grille-observation.md) | Grille pour le repli modéré (à créer) |
| [08-analyse.md](08-analyse.md) | Rempli après les tests |
| [09-rapport.md](09-rapport.md) | Rempli après les tests, format constat / preuve / recommandation |
| [10-formulaire-sus.md](10-formulaire-sus.md) | Questionnaire final (SUS + ouvertes) intégré dans fin.html + récepteur auto-hébergé |

Le code du runner (celui qui fait tourner le test dans le navigateur) vit
dans [`tests-utilisateurs/`](../../tests-utilisateurs/) à la racine du dépôt.

## Calendrier

| Quand | Quoi |
|---|---|
| Fin de la séance du 6 décembre | Préparer le protocole et commencer le runner |
| Séance suivante (TD + démo) | Présenter au professeur pour commentaires, puis faire passer les tests à des camarades |
| Dernière séance | Rapport (ce dossier) + vidéo |

## Limites assumées

- Échantillon petit (3 à 5 personnes), scores indicatifs, pas statistiques.
- Pas de pensée à voix haute automatique en non modéré ; compensée par une
  question ouverte finale.
- Le site public (GitHub Pages depuis `main`) n'est pas à jour :
  les tests utilisent une préview déployée depuis `projet-libre-8web101`
  ou un serveur local.

## Mise en ligne du site de test

Voir [11-mise-en-ligne.md](11-mise-en-ligne.md).
