$ErrorActionPreference = "Stop"

if (-not (Test-Path ".env")) {
    Write-Host "Missing .env. Copy .env.example to .env and fill in your ngrok token and Flask secret." -ForegroundColor Yellow
    exit 1
}

Write-Host "Starting CyberAwareness Lab and ngrok..."
docker compose up --build -d
if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed to start." }

$publicUrl = $null
for ($i = 0; $i -lt 45; $i++) {
    Start-Sleep -Seconds 2
    try {
        $tunnels = Invoke-RestMethod -Uri "http://127.0.0.1:4040/api/tunnels" -TimeoutSec 2
        $active = $tunnels.tunnels | Where-Object { $_.proto -eq "https" } | Select-Object -First 1
        if ($active) { $publicUrl = $active.public_url; break }
    } catch {}
}

if (-not $publicUrl) {
    docker compose logs --tail=60 ngrok
    throw "Could not obtain the ngrok HTTPS URL. Check your token and ngrok account."
}

docker compose exec -T --user root app python scripts/generate_qr.py --demo $publicUrl
if ($LASTEXITCODE -ne 0) { throw "QR generation failed." }

Write-Host ""
Write-Host "LAB IS READY" -ForegroundColor Green
Write-Host "Participant URL: $publicUrl"
Write-Host "QR codes (in .\output\):"
Write-Host "  access-qr.png       -> home / participant URL"
Write-Host "  login-demo-qr.png   -> login demo  ($publicUrl/phishing/login)"
Write-Host "  gift-demo-qr.png    -> gift demo   ($publicUrl/camera/gift)"
Write-Host "Share the URL only with approved participants — demo mode has no access code, so anyone with the link can open every page including /admin."
Write-Host "Stop everything with: docker compose down"
