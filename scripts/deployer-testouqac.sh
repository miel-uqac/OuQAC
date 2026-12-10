#!/bin/sh
# ====================================================================
# APPLICATION : OùQAC - Outils
# FICHIER : deployer-testouqac.sh
# RÔLE : Met en ligne le site de test d'utilisabilité (PWA + tests-utilisateurs)
# ====================================================================
# Usage : TESTOUQAC_SSH=utilisateur@adresse-du-vps sh scripts/deployer-testouqac.sh
# (le dépôt est public : l'utilisateur et l'adresse du VPS ne sont pas écrits ici).
#
# Copie index.html, communaute, shared, graph, plans/pp, plans/couleur et tests-utilisateurs
# du commit courant vers /data/sites/testouqac (conteneur Docker « caddy »). Le service de
# collecte des réponses (conteneur testouqac-collecte) n'est PAS touché.
#
# Particularité : le manifeste du PWA est adapté pour CE site seulement. Sur le site public, la portée
# de l'appli installée est /communaute/ ; ici elle est la racine et elle démarre sur le test, sinon
# la page d'accueil du test et le questionnaire final s'ouvriraient comme des liens externes (barre
# d'adresse du navigateur) depuis l'appli installée.
set -eu
: "${TESTOUQAC_SSH:?définir TESTOUQAC_SSH=utilisateur@adresse}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
git archive --format=tar HEAD index.html communaute shared graph plans/pp plans/couleur tests-utilisateurs | tar -x -C "$TMP"
node -e '
const fs = require("fs");
const p = process.argv[1];
const m = JSON.parse(fs.readFileSync(p, "utf8"));
m.id = "/tests-utilisateurs/";
m.scope = "../";
m.start_url = "../tests-utilisateurs/";
fs.writeFileSync(p, JSON.stringify(m, null, 4) + "\n");
' "$TMP/communaute/manifest.webmanifest"
tar -c -C "$TMP" . | ssh -o BatchMode=yes "$TESTOUQAC_SSH" 'rm -rf ~/testouqac-site && mkdir ~/testouqac-site && tar -x -C ~/testouqac-site && docker exec caddy sh -c "rm -rf /data/sites/testouqac/* /data/sites/testouqac/.[!.]* 2>/dev/null; true" && docker cp ~/testouqac-site/. caddy:/data/sites/testouqac/ && echo "site de test déployé"'
