#!/bin/bash
# R41: publishes GitHub Pages: dist/ (run `npm run verify` first) plus site/ (the trailers, which stream from
# https://sphilius.github.io/rerun/trailers/ and stay out of the game's size budget), as one orphan commit force-pushed
# to gh-pages. Push main first: the itch workflow builds main's release build after each Pages build.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f dist/index.html ] || { echo "no dist/: run npm run verify first"; exit 1; }
out=$(mktemp -d)
cp -r dist/. "$out/"
cp -r site/. "$out/"
touch "$out/.nojekyll"
sha=$(git rev-parse --short HEAD)
url=$(git remote get-url origin)
name=$(git config user.name); mail=$(git config user.email)
cd "$out"
git init -q
git checkout -q --orphan gh-pages
git add -A
git -c user.name="$name" -c user.email="$mail" commit -qm "Publish main $sha"
git remote add origin "$url"
git push -f origin gh-pages 2>&1 | tail -2 || true
git ls-remote origin gh-pages
