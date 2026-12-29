#!/usr/bin/env bash
# Programme dans Buffer aujourd’hui, demain et après-demain (ou le jour donné dans JOUR). Lancé par .github/workflows/publier.yml
set -uo pipefail
if [ "${ACTION:-}" = "canaux" ]; then exec node reseaux/publier.mjs --canaux; fi
jour() { TZ=Europe/Paris date -d "$1" +%F; }
if [ -n "${JOUR:-}" ]; then JOURS="$JOUR"
elif [ "${ACTION:-}" = "brouillon" ]; then JOURS="$(jour tomorrow)"
else JOURS="$(jour today) $(jour tomorrow) $(jour '2 days')"; fi

TAGS=$(gh release list --repo "$GITHUB_REPOSITORY" --limit 50 --json tagName,createdAt --jq 'sort_by(.createdAt) | reverse | .[].tagName' | grep '^reseaux-') || { echo "Impossible de lire les Releases."; exit 1; }
KO=0
for J in $JOURS; do
  echo "──────── $J"
  T=""
  for t in $TAGS; do
    if gh release view "$t" --repo "$GITHUB_REPOSITORY" --json assets --jq '.assets[].name' < /dev/null | grep -x "$J.zip" > /dev/null; then T="$t"; break; fi
  done
  if [ -z "$T" ]; then echo "Pas encore de publications fabriquées pour le $J."; continue; fi
  S="semaine-$J"; mkdir -p "$S/$J"
  if ! gh release download "$T" --repo "$GITHUB_REPOSITORY" --dir "$S" --clobber --pattern "$J.zip" --pattern publications.json || ! unzip -q -o "$S/$J.zip" -d "$S/$J"; then echo "Téléchargement raté pour le $J."; KO=1; continue; fi
  if [ "${ACTION:-}" = "brouillon" ]; then node reseaux/publier.mjs "$S" "$J" --brouillon || KO=1
  else node reseaux/publier.mjs "$S" "$J" || KO=1; fi
done
exit $KO
