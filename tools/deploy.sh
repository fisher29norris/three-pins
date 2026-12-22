#!/bin/sh
# Builds the game and publishes it to the gh-pages branch.
set -e
cd "$(dirname "$0")/.."
npm test && npx vite build
cp SOURCES.md src/fonts/OFL.txt dist/
cp node_modules/three/LICENSE dist/three-LICENSE.txt
T=$(mktemp -d)
git worktree prune
git fetch -q origin gh-pages
git worktree add -q -f --detach "$T" origin/gh-pages
find "$T" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r dist/. "$T"/
git -C "$T" add -A
git -C "$T" commit -qm "Publish $(git rev-parse --short HEAD)" -m "${TRAILER:-}" || echo "Nothing new to publish"
git -C "$T" push -q origin HEAD:gh-pages
git worktree remove --force "$T"
