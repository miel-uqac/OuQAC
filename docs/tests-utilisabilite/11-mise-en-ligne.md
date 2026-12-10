# 11 Mise en ligne du site de test

Le site de test (`testouqac.malobesson.fr`) publie le PWA et le dossier `tests-utilisateurs/`
du commit courant. L'adresse et l'utilisateur SSH du VPS ne sont pas dans le dépôt (public) :

```bash
TESTOUQAC_SSH=utilisateur@adresse-du-vps sh scripts/deployer-testouqac.sh
```

Le script ne touche ni au site `ouqac` ni au service de collecte des réponses
(`testouqac-collecte`, voir [10-formulaire-sus.md](10-formulaire-sus.md)).

## Ce site ne sert que le test

Toute requête vers la page de l'appli (`/communaute/`, `/communaute`, `/communaute/index.html`) **sans**
`?testSession=…` est renvoyée (302) vers `/tests-utilisateurs/` : un lien direct, un favori ou l'appli
installée arrivent sur l'accueil du test. Avec `?testSession=…` (ce que le test ajoute lui-même), la page
de l'appli est servie ; ses fichiers (`/communaute/js/…`, `sw.js`, manifeste) restent accessibles, le test
en a besoin. La racine `/` renvoie aussi au test. L'accueil et le questionnaire final renvoient vers
`https://ouqac.malobesson.fr` pour essayer l'application librement.

La règle est dans le bloc `testouqac.malobesson.fr` du Caddyfile du VPS (pas dans le dépôt) :

```
@appSansTest {
    path /communaute /communaute/ /communaute/index.html
    not query testSession=*
    header Sec-Fetch-Mode navigate
}
redir @appSansTest /tests-utilisateurs/ 302
```

**La ligne `header Sec-Fetch-Mode navigate` est indispensable.** Sans elle, le service worker de l'appli
télécharge `/communaute/` pour son cache hors ligne, reçoit la redirection et met en cache une réponse
« redirigée » ; le navigateur refuse ensuite de la servir (Safari : « Response served by service worker has
redirections »), et la page ne se recharge plus dès la deuxième tâche. Seules les navigations de l'utilisateur
sont redirigées ; le téléchargement du cache (mode `cors`) reçoit la vraie page. Un navigateur qui a déjà
enregistré le service worker pendant que la redirection était mal réglée garde un cache faussé : fermer la
fenêtre privée, ou effacer les données du site, suffit.

## Pourquoi le manifeste est modifié à la mise en ligne

Sur le site public, l'appli installée a pour portée `/communaute/`. Sur le site de test, la page
d'accueil du test et le questionnaire final sont dans `/tests-utilisateurs/`, **hors de cette portée** :
depuis l'appli installée, ils s'ouvraient comme des liens externes (fenêtre de navigateur avec barre
d'adresse). Le script remplace donc, sur la copie déployée seulement, la portée par la racine du site
(`scope: "../"`) et le démarrage par le test (`start_url: "../tests-utilisateurs/"`). Le manifeste du
dépôt (`communaute/manifest.webmanifest`) et le site public ne changent pas.

- Une appli **déjà installée** garde l'ancien manifeste : la désinstaller et la réinstaller (iOS ne met
  pas le manifeste à jour tout seul ; Android le fait parfois après quelques jours).
- Dans l'appli installée, ouvrir l'appli démarre sur la page d'accueil du test.
- Les participants ouvrent le lien dans leur navigateur : l'installation n'est pas demandée pour le test
  (l'écran d'installation est sauté, voir [02-taches.md](02-taches.md)).
