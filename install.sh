#!/usr/bin/env bash
set -euo pipefail
SITE="$(cd "$(dirname "$0")" && pwd)"
SERVICE="paia-internships"
for key in MONGODB_URI NAME PASSWORD; do
  grep -qE "^$key=.+" "$SITE/.env" 2>/dev/null || { echo "Fill in $key in $SITE/.env first, from .env.example" >&2; exit 1; }
done
chmod 600 "$SITE/.env"
sudo systemctl stop "$SERVICE" 2>/dev/null || true
(cd "$SITE" && npm ci --omit=dev --silent)
(cd "$SITE" && npm run --silent seed)
sudo tee "/etc/systemd/system/$SERVICE.service" >/dev/null <<UNIT
[Unit]
Description=the user's internship lists
After=network-online.target
Wants=network-online.target

[Service]
User=$(whoami)
WorkingDirectory=$SITE
ExecStart=$(command -v node) --env-file=$SITE/.env $SITE/app.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now "$SERVICE"
echo "$SERVICE is ON."
