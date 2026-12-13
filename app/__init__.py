import os
import secrets

from flask import Flask

def create_app():
    app = Flask(__name__)
    app.config.update(
        # No env setup needed: use FLASK_SECRET_KEY if provided, otherwise
        # generate a fresh random secret at startup (demo mode -- sessions
        # hold nothing sensitive and restart anyway). Deliberately NOT a
        # fixed hardcoded string: this repo is public.
        SECRET_KEY=os.environ.get("FLASK_SECRET_KEY") or secrets.token_urlsafe(48),
        # Demo mode: no access codes required (kept optional for compatibility).
        ACCESS_CODE=os.environ.get("LAB_ACCESS_CODE", ""),
        ADMIN_ACCESS_CODE=os.environ.get("ADMIN_ACCESS_CODE") or os.environ.get("LAB_ACCESS_CODE", ""),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        PERMANENT_SESSION_LIFETIME=60 * 60 * 4,
    )

    from .routes import main
    app.register_blueprint(main)

    @app.after_request
    def security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = "camera=(self), microphone=()"
        response.headers["Cache-Control"] = "no-store"
        return response

    return app
