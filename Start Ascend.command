#!/bin/zsh -l
# Double-click to open Ascend. Keep this window open while you use the app; close it to stop.
cd "$(dirname "$0")" || exit 1
if curl -s -o /dev/null http://localhost:5173/api/state; then open http://localhost:5173; exit 0; fi
[ -d node_modules ] || npm install || exit 1
npm run build || exit 1
(sleep 2; open http://localhost:5173) &
exec npx vite preview
