"""Generate QR code(s) for the lab's public (ngrok) URL.

Usage:
  # Single QR for the home/participant URL (legacy behaviour):
  python scripts/generate_qr.py https://your-session.ngrok.app
      -> /output/access-qr.png

  # Separate, neatly named QRs for each demo:
  python scripts/generate_qr.py --demo https://your-session.ngrok.app
      -> /output/access-qr.png       (home / participant URL)
      -> /output/login-demo-qr.png   (<base>/phishing/login)
      -> /output/gift-demo-qr.png    (<base>/camera/gift)
"""

import sys
from pathlib import Path

import qrcode

OUTPUT_DIR = Path("/output")


def validate_url(url):
    # Any HTTPS public URL works (ngrok, Render, custom domain...).
    # No ngrok/Render host check -- just refuse plain http/localhost QRs.
    if not url.startswith("https://"):
        raise SystemExit("Refusing to create a QR code: expected an HTTPS URL.")


def make_qr(url, filename):
    output = OUTPUT_DIR / filename
    output.parent.mkdir(parents=True, exist_ok=True)
    qr = qrcode.QRCode(box_size=10, border=4)
    qr.add_data(url)
    qr.make(fit=True)
    qr.make_image(fill_color="black", back_color="white").save(output)
    print(f"QR code saved to {output}")
    print(f"  URL: {url}")
    return output


def main(argv):
    args = [a.strip() for a in argv[1:]]
    if args and args[0] == "--demo":
        if len(args) != 2:
            raise SystemExit(
                "Usage: python scripts/generate_qr.py --demo https://your-session.ngrok.app"
            )
        base = args[1].rstrip("/")
        validate_url(base)
        make_qr(base, "access-qr.png")
        make_qr(base + "/phishing/login", "login-demo-qr.png")
        make_qr(base + "/camera/gift", "gift-demo-qr.png")
        return

    if len(args) != 1:
        raise SystemExit(
            "Usage: python scripts/generate_qr.py [--demo] https://your-session.ngrok.app"
        )
    url = args[0]
    validate_url(url)
    make_qr(url, "access-qr.png")


if __name__ == "__main__":
    main(sys.argv)
