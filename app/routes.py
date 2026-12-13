import base64
import binascii
import fcntl
import hmac
import json
import os
from datetime import datetime, timezone
from uuid import uuid4

from flask import Blueprint, current_app, jsonify, redirect, render_template, request, session, url_for

main = Blueprint("main", __name__)

# Dummy-login submissions for the phishing demo. Stored only in /tmp
# (tmpfs in the container: memory-backed, never written to persistent disk,
# and lost when the container restarts). Shared across gunicorn workers
# via this file, guarded by an advisory lock.
STORE_PATH = os.environ.get("SUBMISSIONS_FILE", "/tmp/cyber-lab-submissions.json")
LOCK_PATH = STORE_PATH + ".lock"


def _load_submissions():
    try:
        with open(STORE_PATH, encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def _save_submission(entry):
    with open(LOCK_PATH, "a+", encoding="utf-8") as lock_fh:
        fcntl.flock(lock_fh, fcntl.LOCK_EX)
        try:
            submissions = _load_submissions()
            submissions.append(entry)
            tmp_path = STORE_PATH + ".tmp"
            with open(tmp_path, "w", encoding="utf-8") as fh:
                json.dump(submissions, fh)
            os.replace(tmp_path, STORE_PATH)
        finally:
            fcntl.flock(lock_fh, fcntl.LOCK_UN)


def _clear_submissions():
    with open(LOCK_PATH, "a+", encoding="utf-8") as lock_fh:
        fcntl.flock(lock_fh, fcntl.LOCK_EX)
        try:
            with open(STORE_PATH, "w", encoding="utf-8") as fh:
                json.dump([], fh)
        finally:
            fcntl.flock(lock_fh, fcntl.LOCK_UN)


# Gift-demo entries (registration details + compressed demo photo frames).
# Same rules as above: /tmp tmpfs only, admin-dashboard-only visibility,
# wiped on container restart or via the admin "clear" action. Frames are
# expected to arrive already compressed client-side (320px JPEG); the
# server additionally caps count/size and validates the data URL.
GIFT_STORE_PATH = os.environ.get("GIFT_FILE", "/tmp/cyber-lab-gift.json")
GIFT_LOCK_PATH = GIFT_STORE_PATH + ".lock"
GIFT_MAX_PHOTOS = 20
GIFT_MAX_PHOTO_B64 = 350_000  # ~256 KB decoded per frame


def _gift_load():
    try:
        with open(GIFT_STORE_PATH, encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def _gift_write(entries):
    tmp_path = GIFT_STORE_PATH + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as fh:
        json.dump(entries, fh)
    os.replace(tmp_path, GIFT_STORE_PATH)


def _gift_create(entry):
    with open(GIFT_LOCK_PATH, "a+", encoding="utf-8") as lock_fh:
        fcntl.flock(lock_fh, fcntl.LOCK_EX)
        try:
            entries = _gift_load()
            entries.append(entry)
            _gift_write(entries)
        finally:
            fcntl.flock(lock_fh, fcntl.LOCK_UN)


def _gift_append_photo(entry_id, data_url):
    with open(GIFT_LOCK_PATH, "a+", encoding="utf-8") as lock_fh:
        fcntl.flock(lock_fh, fcntl.LOCK_EX)
        try:
            entries = _gift_load()
            for entry in entries:
                if entry.get("id") == entry_id:
                    if len(entry.get("photos", [])) >= GIFT_MAX_PHOTOS:
                        return "full"
                    entry.setdefault("photos", []).append(data_url)
                    _gift_write(entries)
                    return "ok"
            return "not_found"
        finally:
            fcntl.flock(lock_fh, fcntl.LOCK_UN)


def _gift_clear():
    with open(GIFT_LOCK_PATH, "a+", encoding="utf-8") as lock_fh:
        fcntl.flock(lock_fh, fcntl.LOCK_EX)
        try:
            _gift_write([])
        finally:
            fcntl.flock(lock_fh, fcntl.LOCK_UN)


def _valid_photo(data_url):
    if not isinstance(data_url, str) or not data_url.startswith("data:image/jpeg;base64,"):
        return False
    payload = data_url.split(",", 1)[1]
    if not payload or len(payload) > GIFT_MAX_PHOTO_B64:
        return False
    try:
        base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError):
        return False
    return True


def _is_admin():
    # Demo mode: admin access is not gated (see note above).
    return True


# Demo mode: no access-code gate and no admin login (frictionless local
# demo). Every route is open to anyone who can reach this server/tunnel,
# including /admin -- only run this on trusted demo links.


@main.get("/health")
def health():
    return {"status": "ok"}


@main.get("/login")
def login():
    # Demo mode: no lab access code -- old links just land on the home page.
    return redirect(url_for("main.index"))


@main.get("/admin/login")
def admin_login():
    # Demo mode: no admin code -- old links just land on the dashboard.
    return redirect(url_for("main.admin_dashboard"))


@main.post("/admin/logout")
def admin_logout():
    session.clear()
    return redirect(url_for("main.index"))


@main.get("/admin")
def admin_dashboard():
    submissions = list(reversed(_load_submissions()))
    gift_entries = list(reversed(_gift_load()))
    return render_template(
        "admin.html", submissions=submissions, count=len(submissions),
        gift_entries=gift_entries, gift_count=len(gift_entries),
    )


@main.get("/admin/api/submissions")
def admin_submissions():
    return jsonify(list(reversed(_load_submissions())))


@main.post("/admin/clear")
def admin_clear():
    _clear_submissions()
    return redirect(url_for("main.admin_dashboard"))


@main.get("/admin/api/gift")
def admin_gift():
    return jsonify(list(reversed(_gift_load())))


@main.post("/admin/gift/clear")
def admin_gift_clear():
    _gift_clear()
    return redirect(url_for("main.admin_dashboard"))


@main.post("/logout")
def logout():
    session.clear()
    return redirect(url_for("main.index"))


@main.get("/")
def index():
    return render_template("index.html", is_admin=_is_admin())


@main.get("/phishing")
def phishing():
    return render_template("phishing.html", is_admin=_is_admin())


@main.get("/phishing/mail")
def phishing_mailbox():
    # Full-screen training mailbox containing the spoofed Facebook email.
    return render_template("mailbox.html")


def _record_submission():
    entry = {
        "id": uuid4().hex[:12],
        "ts": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
        "identifier": request.form.get("identifier", "")[:128],
        "password": request.form.get("password", "")[:256],
        "user_agent": request.headers.get("User-Agent", "")[:200],
    }
    _save_submission(entry)
    return entry


@main.route("/phishing/login", methods=["GET", "POST"])
def phishing_login():
    # Full-page dummy Facebook-style login, reached by clicking the button
    # in the simulated "account suspended" email — like a real phish landing
    # page. Clearly labeled as a simulation (ribbon in the template).
    submitted = _record_submission() if request.method == "POST" else None
    return render_template("fake_login.html", submitted=submitted)


@main.get("/camera")
def camera():
    return render_template("camera.html")


@main.get("/camera/gift")
def camera_gift():
    # Full-page Christmas-gift spin-wheel demo (Module 02). Registration
    # details and compressed demo frames are posted to the lab server and
    # kept only in /tmp (admin-viewable, wiped on restart/clear).
    return render_template("gift.html")


@main.post("/camera/gift/register")
def gift_register():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()[:60]
    mobile = str(data.get("mobile", "")).strip()[:20]
    city = str(data.get("city", "")).strip()[:40]
    if not name or not mobile:
        return jsonify({"error": "name and mobile are required (demo details only)"}), 400
    entry = {
        "id": uuid4().hex[:12],
        "ts": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
        "name": name,
        "mobile": mobile,
        "city": city,
        "user_agent": request.headers.get("User-Agent", "")[:200],
        "photos": [],
    }
    _gift_create(entry)
    return jsonify({"id": entry["id"]}), 201


@main.post("/camera/gift/photo")
def gift_photo():
    data = request.get_json(silent=True) or {}
    entry_id = str(data.get("id", ""))
    photo = data.get("photo", "")
    if not _valid_photo(photo):
        return jsonify({"error": "expected a compressed JPEG data URL within size limits"}), 400
    result = _gift_append_photo(entry_id, photo)
    if result == "not_found":
        return jsonify({"error": "unknown gift entry; register first"}), 404
    if result == "full":
        return jsonify({"error": "photo limit reached for this entry"}), 409
    return jsonify({"ok": True})
