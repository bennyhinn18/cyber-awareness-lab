# CyberAwareness Lab — QR + ngrok edition

A local training portal in frictionless demo mode (no access codes — every page, including `/admin`, is open to anyone who can reach the server/tunnel URL), with an interactive phishing simulation, a clearly labeled dummy Facebook-style login, a Christmas-gift camera demo, and a facilitator admin dashboard. It never asks for real credentials — participants enter fake demo credentials/details only — and gift-demo frames are captured visibly, compressed, and kept only in this lab’s memory-only admin store.

## Prerequisites
- Docker Desktop / Docker Engine with Docker Compose.
- An ngrok account and authtoken.
- Windows PowerShell, or Bash on macOS/Linux.

## One-time setup
1. **Local Docker + ngrok flow only:** copy `.env.example` to `.env` (or `env.example` if your file manager hides dotfiles — same content) and set `NGROK_AUTHTOKEN` from your ngrok dashboard. On Render or localhost-only presenting, **no `.env`/env vars are needed at all**.
2. No Flask secret to set: the app uses `FLASK_SECRET_KEY` if provided, otherwise auto-generates a random one at startup. (Demo mode: there are no lab/admin access codes either — pages are open to anyone with the URL.)

Do not commit or share `.env`. Do not put the ngrok token in source code, QR codes, or slides.

## Start (one command after setup)
Windows PowerShell:
```powershell
.\start.ps1
```

macOS/Linux:
```bash
chmod +x start.sh
./start.sh
```

The script starts Docker Compose, waits for the ngrok HTTPS endpoint, and writes three QR codes into `output/`: `access-qr.png` (home), `login-demo-qr.png` (login demo, `/phishing/login`), and `gift-demo-qr.png` (gift demo, `/camera/gift`) — show the matching demo QR for each module. There is no access code in demo mode — anyone who scans a QR can open every page, including `/admin`, so only share them with the intended group and shut the tunnel down promptly.

## Stop
```bash
docker compose down
```

Stop the tunnel and remove the containers when the session ends. To remove the generated QRs (`access-qr.png`, `login-demo-qr.png`, `gift-demo-qr.png`):
- Windows: `Remove-Item .\\output\\access-qr.png`
- macOS/Linux: `rm -f output/access-qr.png`

## Host on Render (free tier)

Deploy manually in the dashboard (**New → Web Service → Language: Docker → plan: free** → health check `/health` → **no env vars to set** — the Flask secret auto-generates at startup and no ngrok token is involved); `render.yaml` is an optional reference spec — no Blueprint/Pro plan is needed. The public HTTPS URL replaces ngrok; the app binds `$PORT` with an 8000 fallback for local runs. No database is required: demo captures live in memory-only `/tmp` stores and are wiped on restart/spin-down by design. Render's free Postgres (1 GB) exists but expires 30 days after creation — unnecessary for this demo; compressed photos are served inline as data URLs from the same service, so no separate image hosting is needed. Free web services spin down after 15 minutes idle (~1 min wake, captures lost): warm the service up before presenting and keep `/admin` open during the talk. See `PRESENTATION.md` for the full runbook.

## Network and privacy design
- Flask is not published on a host port; it is reachable by ngrok only over the private Compose network.
- The ngrok local inspection API is bound to `127.0.0.1:4040`, not the LAN.
- Demo mode is frictionless: there is no access-code gate and no admin login. Anyone who can reach the tunnel URL can open every page including `/admin` (demo captures included) — treat the URL like the room key and shut it down after the session.
- Camera demos request permission only after a button click. The classic demo (`/camera`) stops tracks immediately with no preview or capture. The Christmas-gift demo (`/camera/gift`) is a labeled simulation: a spin-wheel lure requests permission on SPIN; if allowed, it visibly captures demo frames every 2 seconds (red REC banner + live thumbnails, up to 20), compresses them client-side (320px JPEG), and sends them to this lab’s server, where they’re kept only in `/tmp` memory (never persistent disk) and shown — together with the entered name/mobile/city — on `/admin`. Tracks stop when done/stopped, a debrief explains the trick, and the admin “Clear gift captures” button (or a container restart) wipes them. Its countdown, “recent winners”, and offers are fake; never enter real personal details there.
- The phishing scenario is a labeled simulation: a full-screen training mailbox (`/phishing/mail`) containing a spoofed “Facebook Security Team” email (“Your account will be suspended”) whose button opens a full-page dummy Facebook-style login (`/phishing/login`, with a prominent simulation ribbon). It accepts **fake demo credentials only** (the page and login say so prominently). Submissions are stored only in the container's `/tmp` (memory-backed tmpfs — never persistent disk, wiped on restart or via "Clear all captures") and are visible on `/admin` (open in demo mode — no admin login). Nothing is sent to any external site. Instruct participants to never use a real password here.
- Facilitator flow: open `/admin` directly (no login), then have a participant submit the dummy login — the capture appears on the dashboard (auto-refreshes every 3s) with a click-to-reveal password, demonstrating exactly what a phisher receives. Gift-demo registrations and compressed photos likewise appear live in the gift section (auto-refreshes every 5s).
- A public tunnel makes the site reachable from the internet with **no login at all** in demo mode. Use only during the approved event, share the URL only with participants, and shut down promptly afterward.
- This is a controlled awareness demo, not a production hosting configuration.

## Troubleshooting
- If ngrok fails, check `docker compose logs ngrok` and confirm the authtoken is valid.
- If the QR is not generated, check `docker compose logs app` and confirm the image build completed.
- If camera permission is unavailable, use a modern mobile browser and open the HTTPS ngrok URL (not an embedded in-app browser).
