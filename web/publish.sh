#!/bin/sh
# Builds the public version and puts the built files on the main branch, which is what phones open. The code lives on the source branch.
set -e
cd "$(dirname "$0")/.."
npm run web
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
gh repo clone thehypercoder/Ascend "$T/site" -- -q
find dist-web -name '* *' -delete      # "name 2.webp": copies iCloud makes of files on the Desktop
rsync -a --delete --exclude .git dist-web/ "$T/site/"
cd "$T/site"
git add -A
git -c user.name=thehypercoder -c user.email=289816465+thehypercoder@users.noreply.github.com commit -qm "${1:-Update Ascend}

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
git push -q origin HEAD:main
