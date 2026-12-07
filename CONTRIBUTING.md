# Contribuer à OùQAC

Merci de participer au projet. Cette page décrit comment proposer un changement.

## 1. Mettre en place son poste

Voir la section « Contribuer au projet » du [README](README.md) : serveur local avec Python, puis, pour les vérifications, Node.js (version 20.19 ou plus) et `npm install`.

## 2. Branches

- On ne travaille jamais directement sur `main` : c'est la version rendue au client et celle qui est publiée.
- La branche d'intégration de l'équipe est `projet-libre-8web101`.
- Chaque travail se fait sur une branche créée depuis `projet-libre-8web101`, nommée selon son type :

| Préfixe | Usage | Exemple |
|---|---|---|
| `feat/` | nouvelle fonctionnalité | `feat/marqueurs-interactifs` |
| `fix/` | correction de bug | `fix/bugs-admin` |
| `docs/` | documentation seulement | `docs/wiki-astar` |
| `chore/` | outillage, dépendances, hygiène du dépôt | `chore/ci-outillage` |

## 3. Messages de commit

Un commit = un changement cohérent. Le message commence par le type, deux-points, puis une phrase en français à l'impératif ou au présent :

```
fix: affiche les niveaux dans les messages du validateur
feat: ajoute la logique des liens de destination
docs: documente la PWA et la mise à jour du cache
```

## 4. Avant d'ouvrir une pull request

Ces deux commandes doivent passer (la CI les relance à chaque pull request) :

```bash
npm test
npm run lint
```

Si ton changement touche un plan SVG ou ajoute, renomme ou supprime un fichier du panel communauté, mets aussi à jour `CACHE_VERSION` et `PRECACHE_URLS` dans `communaute/sw.js` (voir [docs/pwa.md](docs/pwa.md)).

## 5. Pull request

- Elle vise `projet-libre-8web101`, jamais `main`.
- Une pull request = un sujet. Si le travail n'est pas fini, ouvre-la en **brouillon** (draft).
- Remplis la liste du modèle de pull request : elle sert de relecture.
- Au moins une autre personne de l'équipe relit avant le merge. Les propriétaires des fichiers (voir `.github/CODEOWNERS`) sont demandés automatiquement.
- Si deux branches modifient les mêmes lignes, celle qui est mergée en second résout le conflit en gardant ce qui est voulu par les deux côtés, puis relance `npm test`.

## 6. Les données du graphe

`graph/graph.json` est produit par le panel admin (bouton « Sauvegarder »). Évite de le modifier à la main, et lance « Valider le graphe » avant de le commiter (voir [docs/validation-graphe.md](docs/validation-graphe.md)). Les étages sont désignés par leur niveau (voir [docs/convention-niveaux.md](docs/convention-niveaux.md)).
