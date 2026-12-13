#!/usr/bin/env bash
set -euo pipefail

if [[ ! -f .env ]]; then
  echo "Missing .env. Copy .env.example to .env and fill in your ngrok token and Flask secret."
  exit 1
fi

echo "Starting CyberAwareness Lab and ngrok..."
docker compose up --build -d

PUBLIC_URL=""
for _ in $(seq 1 45); do
  sleep 2
  PUBLIC_URL="$(python3 - <<'PY'
import json, urllib.request
try:
    data = json.load(urllib.request.urlopen("http://127.0.0.1:4040/api/tunnels", timeout=2))
    print(next((t["public_url"] for t in data.get("tunnels", []) if t.get("proto") == "https"), ""))
except Exception:
    print("")
PY
)"
  [[ -n "$PUBLIC_URL" ]] && break
done

if [[ -z "$PUBLIC_URL" ]]; then
  docker compose logs --tail=60 ngrok
  echo "Could not obtain ngrok HTTPS URL. Check your token and ngrok account."
  exit 1
fi

docker compose exec -T --user root app python scripts/generate_qr.py --demo "$PUBLIC_URL"

echo
echo "LAB IS READY"
echo "Participant URL: $PUBLIC_URL"
echo "QR codes (in ./output/):"
echo "  access-qr.png       -> home / participant URL"
echo "  login-demo-qr.png   -> login demo  ($PUBLIC_URL/phishing/login)"
echo "  gift-demo-qr.png    -> gift demo   ($PUBLIC_URL/camera/gift)"
echo "Share the URL only with approved participants — demo mode has no access code, so anyone with the link can open every page including /admin."
echo "Stop everything with: docker compose down"
