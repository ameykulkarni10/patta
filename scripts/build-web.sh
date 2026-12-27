#!/bin/sh
# Builds the Patta web app from the React Native app: patta.web01labs.com/app/
# Run from the repo root after changing the app.
set -e
cd mobile && rm -rf /tmp/patta-web && CI=1 npx expo export -p web --output-dir /tmp/patta-web && cd ..
rm -rf app && cp -r /tmp/patta-web app
cp img/icon-192.png img/icon-512.png app/
cat > app/manifest.json <<'JSON'
{
  "name": "Patta — card game scores",
  "short_name": "Patta",
  "description": "Scorekeeper for Rummy, Kachuful, Mendikot, 29, Teen Patti and more.",
  "start_url": "/app/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#0a1f18",
  "theme_color": "#0a1f18",
  "icons": [
    {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
    {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}
  ]
}
JSON
python3 - <<'PY'
import re
p='app/index.html'; s=open(p).read()
head='<title>Patta — card game scores</title><meta name="description" content="Free scorekeeper for Indian card games: Rummy, Kachuful, Mendikot, 29, Teen Patti and more. No login."><meta name="theme-color" content="#0a1f18"><link rel="manifest" href="/app/manifest.json"><link rel="icon" href="/app/icon-192.png"><link rel="apple-touch-icon" href="/app/icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Patta">'
s=re.sub(r'<title>.*?</title>',head,s,count=1)
s=re.sub(r'<link rel="icon"[^>]*favicon[^>]*>','',s)
open(p,'w').write(s)
PY
echo "Web app rebuilt in app/"
