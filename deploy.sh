#!/usr/bin/env bash
# Builds the site and pushes to gh-pages branch for GitHub Pages deployment.
set -e

echo "Building LibroLibre..."
npm run build

echo "Deploying to gh-pages..."
cd dist

git init -q
git config user.email "picanteverde@users.noreply.github.com"
git config user.name "picanteverde"
git checkout -b gh-pages -q

git add -A
git commit -q -m "deploy: $(date '+%Y-%m-%d %H:%M')"
git remote add origin "https://picanteverde:${GH_TOKEN}@github.com/picanteverde/librolibre.git"
git push origin gh-pages --force -q

cd ..
rm -rf dist/.git

echo "Done! Site live at https://picanteverde.github.io/librolibre/"
