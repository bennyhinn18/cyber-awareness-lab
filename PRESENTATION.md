# Presentation runbook — tomorrow

Demo mode is **frictionless**: no access codes, no logins. Anyone who can reach the URL
(localhost on the presenting laptop, or the ngrok URL on phones) can open every page,
including `/admin`. Share the link only with the room, use **fake demo details only**,
and shut the tunnel down right after the session.

Everything the demos “capture” lives only in container memory (`/tmp`): it is wiped on
container restart, and there are Clear buttons on `/admin`. Nothing is written to disk.

## Setup on the presenting laptop (night before, 10 min)

Prerequisites: Docker Desktop (Windows/macOS) **or** Docker Engine + Compose (Linux).
On Linux the presenting user must be in the `docker` group
(`sudo usermod -aG docker $USER`, then log out/in) or every `docker` command fails
with permission errors.

1. Unzip/copy this folder anywhere. Inside it:
   `cp .env.example .env` (Windows PowerShell: `Copy-Item .env.example .env`)
   (Some file managers hide dotfiles — if you can't see `.env.example`, use its visible twin `env.example` instead; it's the same file.)
2. **Only for the local ngrok-tunnel flow:** put a real ngrok token in `.env`
   (`NGROK_AUTHTOKEN`, from dashboard.ngrok.com) if the audience joins from
   their phones. On Render or for local-presenter-only presenting (see below)
   **no `.env` and no env vars are needed at all** — the app auto-generates a
   random Flask secret at startup when `FLASK_SECRET_KEY` is unset, and reads
   no ngrok token itself.
3. Pre-flight (below), then present.

## Start

Full experience (app + ngrok tunnel + QR code for the room):

- macOS/Linux: `./start.sh`
- Windows PowerShell: `.\start.ps1`

Local-only start (presenter screen only, no tunnel, no token needed):

```bash
docker compose up --build -d app
# open http://127.0.0.1:8000
```

Stop everything afterwards: `docker compose down`

## Option B: host on Render (free, no laptop Docker needed)

Best if the presenting laptop is weak (e.g. 4 GB RAM). `render.yaml` is ready:

1. Push this folder to a GitHub repo (Render deploys from a repo or a Docker
   image — a zip alone can't be deployed).
2. Render Dashboard → **New → Web Service** (manual setup — no Blueprint/Pro
   needed; `render.yaml` in this repo is only an optional reference):
   connect the repo, Language **Docker**, Dockerfile `./Dockerfile`,
   plan **Free**, and under Advanced set health check path `/health`.
   **No environment variables to set** — the app auto-generates its Flask
   secret at startup, and there is no ngrok token involved on Render.
   Click **Deploy** (a few minutes); your public URL is
   `https://<service>.onrender.com` (HTTPS included).
3. Audience phones join that URL directly — no ngrok, no laptop server needed.
   Camera works (HTTPS). Generate QRs for it with
   `generate_qr.py --demo https://<service>.onrender.com` (any HTTPS public URL works — no ngrok/Render host check).
4. **Free-plan caveats:** 512 MB RAM; the service spins down after 15 min idle
   (~1 min to wake) **and spin-down wipes the memory-only captures**. Warm it up
   before the talk and keep `/admin` open during it — its polling requests keep
   the instance awake. **No database is needed:** entered details + compressed
   photos live only in container memory by design. (Render does offer a free
   Postgres — 1 GB, but it expires 30 days after creation — unnecessary here;
   photos should never be stored as database blobs anyway.)

## Pre-flight checklist (do this the night before)

- [ ] `docker compose config` runs without errors (validates compose + `ngrok.yml`)
- [ ] Start the stack; home page loads at `http://127.0.0.1:8000`
- [ ] `/phishing` → mailbox → VERIFY → fake Facebook login (full page) submits;
      spinner plays, real facebook.com opens in a new tab (allow pop-ups for this
      site in the presenting browser first), then the reveal panel appears
- [ ] `/admin` shows the fake-login capture; Clear buttons work
- [ ] `/camera/gift`: Hero → Register (fake name/mobile) → wheel page; press SPIN,
      **Allow** camera: wheel spins, red REC banner counts photos every 2s,
      thumbnails appear, after 20 a debrief shows; `/admin` gift section shows the
      entered details + compressed photos. Try **Block** once too (wheel must refuse)
- [ ] If phones will join: ngrok URL loads on a phone, camera prompt works there
      (HTTPS required — localhost and ngrok HTTPS are fine; a plain LAN `http://`
      IP address will be blocked by the browser)
- [ ] QRs: `output/access-qr.png` (home), `output/login-demo-qr.png` (login demo), and `output/gift-demo-qr.png` (gift demo) exist after `start.sh` — print/show the two demo ones separately for each module

## Demo script (suggested flow)

1. **Home** — “Think before you click or allow.” No logins needed today, just fake data.
2. **Phishing (Module 01)** — open the full-screen training mailbox; point out the
   spoofed “Facebook Security Team” sender and urgency. Click VERIFY → full-page fake
   login → submit a fake email/password → spinner → real facebook.com tab opens.
   Ask: *“Notice any difference? You wouldn’t.”* Switch back, reveal the capture,
   open `/admin`, click reveal on the demo password.
3. **Camera gift (Module 02)** — from the dashboard card, ride the funnel: hero hook →
   register fake details → spinner wheel (iPhone 18 Pro Max bait). Press SPIN,
   **Allow** the camera: wheel spins while demo photos snap every 2s behind the red
   banner. Open `/admin` gift section live: details + photos arrived. Stop/clear.
   Debrief: *“The wheel was bait. The permission was the prize.”*
4. **Close** — habits: check the real address before logging in, unique passwords +
   password manager, 2FA, and only grant camera when the feature truly needs it.
   Shut everything down (`docker compose down`) and clear the admin captures.

## Manual QR generation (if `start.sh` wasn’t used)

```bash
# All three QRs (home + the two demos), neatly named:
docker compose exec -T --user root app python scripts/generate_qr.py --demo <your-https-ngrok-url>
# -> ./output/access-qr.png       home / participant URL
# -> ./output/login-demo-qr.png   <url>/phishing/login
# -> ./output/gift-demo-qr.png    <url>/camera/gift

# Single home QR only (legacy):
docker compose exec -T --user root app python scripts/generate_qr.py <your-https-ngrok-url>
```
Show `login-demo-qr.png` when starting Module 01 and `gift-demo-qr.png` for Module 02, so people land directly on the demo they need.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `permission denied … docker.sock` | Linux: add user to `docker` group + re-login (above) |
| Ngrok exits `ERR_NGROK_105` | Placeholder/missing token in `.env` — paste the real authtoken |
| Camera prompt never appears / errors | Use Chrome/Edge over `127.0.0.1` or the HTTPS ngrok URL — never a LAN `http://` IP |
| Real Facebook new tab didn’t open | Pop-up blocker — use the “Open the REAL facebook.com” button; allow pop-ups for the site |
| Wheel won’t spin | Camera was denied (by design) — that’s the lesson; press SPIN and Allow to replay |
| Port 8000 already in use | Stop the other app/container using 8000, or present via ngrok only |
| Photos/details still on `/admin` after the talk | Clear buttons on `/admin`, then `docker compose down` (stores are memory-only) |
