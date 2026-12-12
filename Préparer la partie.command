#!/bin/zsh
# Double-clic dans le Finder : lance l'appli de préparation sur le Mac et l'ouvre dans le navigateur.
cd "$(dirname "$0")"
URL=http://localhost:5173
if lsof -iTCP:5173 -sTCP:LISTEN >/dev/null 2>&1; then
  open "$URL"
  exit 0
fi
[ -d node_modules ] || npm install
(sleep 2; open "$URL") &
echo "Le Chaînon Pourri tourne sur $URL — laisse cette fenêtre ouverte, ferme-la quand tu as fini."
npx vite --port 5173 --strictPort
