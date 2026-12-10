# 10 Questionnaire final (SUS + ouvertes)

Le questionnaire final est **intégré dans l'application**, pas dans un
Google Form. La page `tests-utilisateurs/fin.html` affiche les 10
énoncés SUS, quelques questions ouvertes et trois questions facultatives de
contexte, puis envoie l'ensemble au **récepteur auto-hébergé de l'équipe**
(`/api/reponse`, voir plus bas). Formspree n'est plus utilisé : l'export y était payant.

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

## Récepteur auto-hébergé

| Paramètre | Valeur |
|---|---|
| URL | `https://testouqac.malobesson.fr/api/reponse` (même origine que le site) |
| Programme | [`collecte/serveur.mjs`](../../collecte/serveur.mjs), Node 22 sans dépendance |
| Où il tourne | VPS de Malo (OVH, Strasbourg, France), conteneur Docker `testouqac-collecte` sur le réseau de Caddy |
| Stockage | `~/testouqac-collecte/data/reponses.jsonl` sur le VPS, un objet JSON par ligne |
| Format envoyé | JSON applicatif (`Content-Type: application/json`) |

La constante `COLLECT_ENDPOINT` est en haut de
[`tests-utilisateurs/js/fin.js`](../../tests-utilisateurs/js/fin.js).

**Protections** : taille maximale 200 Ko, champs bornés, une session n'est enregistrée
qu'une fois (un renvoi est ignoré sans erreur), 20 requêtes par minute et par adresse.
**Données personnelles** : l'adresse IP ne sert qu'à limiter le débit, en mémoire ; elle n'est
écrite ni dans le fichier ni dans les journaux (Caddy ne journalise pas les requêtes de ce site).

### Tableau de bord en direct

Adresse : `https://testouqac.malobesson.fr/api/tableau` (identifiant libre, mot de passe demandé
par le navigateur). Il se rafraîchit seul toutes les 10 s et montre : personnes **en cours**
(avec la tâche où elles en sont), démarrés, terminés, quittés en route, SUS moyen et médian,
résultats par tâche et par catégorie, derniers questionnaires et réponses ouvertes. Les sessions
pilotes (`?pilote=1`) sont exclues des chiffres.

- Le mot de passe est dans `~/testouqac-collecte/.dashboard-pass` sur le VPS
  (`ssh <utilisateur>@<ip-du-vps> cat testouqac-collecte/.dashboard-pass`). Il n'est pas dans le dépôt.
- **Présence** : pendant le test, la page envoie toutes les 20 s `POST /api/presence` (identifiant de
  session + tâche en cours, rien d'autre). Une personne est « en cours » si son dernier signal date
  de moins de 60 s et si elle n'a pas encore envoyé son questionnaire. Les signaux restent en mémoire ;
  seule la **première apparition** d'une session est écrite (`sessions.jsonl`, sans adresse IP).
- « Quittés en route » = démarrés − terminés − en cours (estimation : un onglet en veille peut passer
  pour parti puis revenir).
- Le service n'a aucune base de données : le tableau relit `reponses.jsonl` à chaque rafraîchissement.

### Exploitation

Le dépôt est public : l'utilisateur et l'adresse du VPS (`<utilisateur>@<ip-du-vps>`) ne sont pas écrits ici, Malo les a dans ses notes.

```bash
# Récupérer les réponses (à ranger dans docs/tests-utilisabilite/resultats/, non versionné)
scp <utilisateur>@<ip-du-vps>:testouqac-collecte/data/reponses.jsonl docs/tests-utilisabilite/resultats/
# Vérifier que le service tourne
curl https://testouqac.malobesson.fr/api/sante
# Nombre de réponses reçues
ssh <utilisateur>@<ip-du-vps> 'wc -l testouqac-collecte/data/reponses.jsonl'
# Mettre à jour le programme après une modification de collecte/serveur.mjs
scp collecte/serveur.mjs <utilisateur>@<ip-du-vps>:testouqac-collecte/ && ssh <utilisateur>@<ip-du-vps> 'docker restart testouqac-collecte'
```

**Suppression** : à la fin du cours, supprimer `reponses.jsonl` sur le VPS et les copies locales.
Pour une demande d'effacement d'une personne, supprimer la ligne dont `sessionId` correspond
à l'identifiant qu'elle donne.

### Que reçoit le récepteur

Chaque soumission arrive avec les champs suivants, à plat (une colonne par clé)
et la date de réception `receivedAt` ajoutée par le serveur :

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
  `tests-utilisateurs/?pilote=1` (essai de l'équipe, démo). **À filtrer avant toute
  analyse** (le script `npm run analyse` le fait). Sans ce paramètre : `non`.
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

Si le POST échoue (coupure réseau, service arrêté), la page affiche un message d'erreur et laisse le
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
