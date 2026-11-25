import base64
import datetime as dt
import os
import re
import socket
from functools import wraps
import bcrypt
import jwt
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from dotenv import load_dotenv
from flask import Flask, g, jsonify, request
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import CheckConstraint, UniqueConstraint, text
from sqlalchemy.exc import IntegrityError
from werkzeug.middleware.proxy_fix import ProxyFix
load_dotenv() 
app = Flask(__name__)
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)
app.config["SQLALCHEMY_DATABASE_URI"] = os.environ["DATABASE_URL"]
db = SQLAlchemy(app)
JWT_SECRET = os.environ["JWT_SECRET"]
ENC_KEY = base64.b64decode(os.environ["ENC_KEY"])  # must be 32 bytes
if len(ENC_KEY) != 32:
    raise RuntimeError("ENC_KEY must be 32 bytes, base64 encoded")
JWT_MINUTES = int(os.environ.get("JWT_EXPIRY_MINUTES", "15"))
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "true").lower() == "true"
COOKIE_NAME = "access_token"
aesgcm = AESGCM(ENC_KEY)
EVENTS = ["Tech Talk", "Career Fair", "Sports Day", "Cultural Night"]
DIETARY = ["none", "vegetarian", "halal", "vegan"]
class User(db.Model):
    __tablename__ = "users"
    id            = db.Column(db.Integer, primary_key=True)
    name          = db.Column(db.String(50), nullable=False)
    email         = db.Column(db.String(50), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role          = db.Column(db.String(10), nullable=False, default="user")
    created_at    = db.Column(db.DateTime, default=dt.datetime.utcnow)

class EventRegistration(db.Model):
    __tablename__ = "event_registrations"
    __table_args__ = (
        CheckConstraint("seats BETWEEN 1 AND 4", name="chk_seats"),
        UniqueConstraint("user_id", "event_name", name="uq_user_event"),
    )
    id             = db.Column(db.Integer, primary_key=True)
    user_id        = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    full_name      = db.Column(db.String(50), nullable=False)
    event_name     = db.Column(db.String(50), nullable=False)
    seats          = db.Column(db.Integer, nullable=False)
    dietary        = db.Column(db.String(20), nullable=False)
    cnic_encrypted = db.Column(db.Text, nullable=False)
    created_at     = db.Column(db.DateTime, default=dt.datetime.utcnow)
def ok(data=None, status=200):
    return jsonify({"success": True, "data": data, "error": None}), status
def fail(message, status):
    return jsonify({"success": False, "data": None, "error": message}), status
def encrypt(plain):
    """AES-256-GCM: random nonce + ciphertext, stored as base64 text."""
    nonce = os.urandom(12)
    return base64.b64encode(nonce + aesgcm.encrypt(nonce, plain.encode(), None)).decode()
def decrypt(stored):
    raw = base64.b64decode(stored)
    return aesgcm.decrypt(raw[:12], raw[12:], None).decode()
def hash_password(password):
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=12)).decode()
def check_password(password, hashed):
    return bcrypt.checkpw(password.encode(), hashed.encode())
def make_token(user):
    now = dt.datetime.now(dt.timezone.utc)
    return jwt.encode(
        {"sub": str(user.id), "email": user.email, "role": user.role,
         "iat": now, "exp": now + dt.timedelta(minutes=JWT_MINUTES)},
        JWT_SECRET, algorithm="HS256")
def get_json():
    body = request.get_json(silent=True)
    return body if isinstance(body, dict) else None
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
def valid_password(p):
    return isinstance(p, str) and 8 <= len(p) <= 72
def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = request.cookies.get(COOKIE_NAME)
        if not token:
            return fail("Not logged in", 401)
        try:
            claims = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        except jwt.ExpiredSignatureError:
            return fail("Session expired, please log in again", 401)
        except jwt.InvalidTokenError:
            return fail("Invalid token", 401)
        user = db.session.get(User, int(claims["sub"]))
        if user is None:
            return fail("Account no longer exists", 401)
        g.user = user
        return fn(*args, **kwargs)
    return wrapper
def admin_required(fn):
    @wraps(fn)
    @login_required
    def wrapper(*args, **kwargs):
        if g.user.role != "admin":
            return fail("Admins only", 403)
        return fn(*args, **kwargs)
    return wrapper
@app.post("/api/v1/auth/register")
def register():
    body = get_json()
    if body is None:
        return fail("Request body must be JSON", 400)
    name, email, password = body.get("name"), body.get("email"), body.get("password")
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 50:
        return fail("Name is required (max 50 characters)", 400)
    if not isinstance(email, str) or len(email) > 50 or not EMAIL_RE.match(email):
        return fail("A valid email is required", 400)
    if not valid_password(password):
        return fail("Password must be 8-72 characters", 400)
    email = email.strip().lower()
    if User.query.filter_by(email=email).first():
        return fail("This email is already registered", 400)
    user = User(name=name.strip(), email=email, password_hash=hash_password(password), role="user")
    db.session.add(user)
    db.session.commit()
    return ok({"id": user.id, "name": user.name, "email": user.email, "role": user.role}, 201)
@app.post("/api/v1/auth/login")
def login():
    body = get_json()
    if body is None:
        return fail("Request body must be JSON", 400)
    email, password = body.get("email"), body.get("password")
    if not isinstance(email, str) or not isinstance(password, str) or not email or not password:
        return fail("Email and password are required", 400)
    user = User.query.filter_by(email=email.strip().lower()).first()
    if user is None or not check_password(password, user.password_hash):
        return fail("Wrong email or password", 401)
    response, status = ok({"name": user.name, "email": user.email, "role": user.role})
    # The token lives in an HttpOnly cookie, so JavaScript can never read it
    response.set_cookie(COOKIE_NAME, make_token(user), max_age=JWT_MINUTES * 60,
                        httponly=True, secure=COOKIE_SECURE, samesite="Strict", path="/")
    return response, status
@app.post("/api/v1/auth/logout")
@login_required
def logout():
    response, status = ok({"message": "Logged out"})
    response.delete_cookie(COOKIE_NAME, path="/", httponly=True,
                           secure=COOKIE_SECURE, samesite="Strict")
    return response, status
@app.get("/api/v1/auth/me")
@login_required
def me():
    return ok({"name": g.user.name, "email": g.user.email, "role": g.user.role})
@app.post("/api/v1/auth/change-password")
@login_required
def change_password():
    body = get_json()
    if body is None:
        return fail("Request body must be JSON", 400)
    current, new = body.get("current_password"), body.get("new_password")
    if not isinstance(current, str) or not check_password(current, g.user.password_hash):
        return fail("Current password is wrong", 400)
    if not valid_password(new):
        return fail("New password must be 8-72 characters", 400)
    g.user.password_hash = hash_password(new)
    db.session.commit()
    return ok({"message": "Password changed"})
def to_dict(r):
    return {"id": r.id, "user_id": r.user_id, "full_name": r.full_name,
            "event_name": r.event_name, "seats": r.seats, "dietary": r.dietary,
            "cnic": decrypt(r.cnic_encrypted), "created_at": r.created_at.isoformat() + "Z"}
def check_fields(body):
    """Returns (values, None) when valid, or (None, error message)."""
    full_name = body.get("full_name")
    event_name = body.get("event_name")
    dietary = body.get("dietary")
    seats = body.get("seats")
    cnic = body.get("cnic")
    if not isinstance(full_name, str) or not 1 <= len(full_name.strip()) <= 50:
        return None, "Full name is required (max 50 characters)"
    if event_name not in EVENTS:
        return None, "Event must be one of: " + ", ".join(EVENTS)
    if dietary not in DIETARY:
        return None, "Dietary must be one of: " + ", ".join(DIETARY)
    if not isinstance(seats, int) or isinstance(seats, bool) or not 1 <= seats <= 4:
        return None, "Seats must be a whole number from 1 to 4"
    digits = re.sub(r"[-\s]", "", cnic) if isinstance(cnic, str) else ""
    if not re.fullmatch(r"\d{13}", digits):
        return None, "CNIC must be 13 digits"
    return (full_name.strip(), event_name, dietary, seats, digits), None
def find_mine(reg_id):
    """Finds a registration; a normal user may only touch their own."""
    reg = db.session.get(EventRegistration, reg_id)
    if reg is None:
        return None, fail("Registration not found", 404)
    if reg.user_id != g.user.id and g.user.role != "admin":
        return None, fail("You can only change your own registrations", 403)
    return reg, None
@app.get("/api/v1/registrations")
@login_required
def list_registrations():
    query = EventRegistration.query.order_by(EventRegistration.id.desc())
    if g.user.role != "admin":
        query = query.filter_by(user_id=g.user.id)
    return ok([to_dict(r) for r in query.all()])
@app.post("/api/v1/registrations")
@login_required
def create_registration():
    body = get_json()
    if body is None:
        return fail("Request body must be JSON", 400)
    values, error = check_fields(body)
    if error:
        return fail(error, 400)
    full_name, event_name, dietary, seats, cnic = values
    reg = EventRegistration(user_id=g.user.id, full_name=full_name, event_name=event_name,
                            seats=seats, dietary=dietary, cnic_encrypted=encrypt(cnic))
    db.session.add(reg)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return fail("You are already registered for this event", 400)
    return ok(to_dict(reg), 201)
@app.put("/api/v1/registrations/<int:reg_id>")
@login_required
def update_registration(reg_id):
    reg, error = find_mine(reg_id)
    if error:
        return error
    body = get_json()
    if body is None:
        return fail("Request body must be JSON", 400)
    values, error = check_fields(body)
    if error:
        return fail(error, 400)
    reg.full_name, reg.event_name, reg.dietary, reg.seats = values[0], values[1], values[2], values[3]
    reg.cnic_encrypted = encrypt(values[4])
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return fail("You are already registered for this event", 400)
    return ok(to_dict(reg))
@app.delete("/api/v1/registrations/<int:reg_id>")
@login_required
def delete_registration(reg_id):
    reg, error = find_mine(reg_id)
    if error:
        return error
    db.session.delete(reg)
    db.session.commit()
    return ok({"message": "Registration deleted"})
@app.get("/api/v1/admin/users")
@admin_required
def admin_users():
    users = User.query.order_by(User.id).all()
    return ok([{"id": u.id, "name": u.name, "email": u.email, "role": u.role} for u in users])
def lab_ip():
    configured = os.environ.get("LAB_IP", "")
    if configured and "XX" not in configured:
        return configured
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return "unknown"
@app.get("/api/v1/health")
def health():
    try:
        db.session.execute(text("SELECT 1"))
        database_works = True
    except Exception:
        db.session.rollback()
        database_works = False
    return ok({"hostname": socket.gethostname(), "ip": lab_ip(),
               "database_reachable": database_works})
@app.errorhandler(404)
def not_found(_):
    return fail("Not found", 404)
@app.errorhandler(405)
def wrong_method(_):
    return fail("Method not allowed", 405)
@app.errorhandler(500)
def server_error(_):
    return fail("Internal server error", 500)
@app.cli.command("create-admin")
def create_admin():
    """Run:  flask --app app create-admin"""
    import getpass
    name = input("Admin name: ").strip()
    email = input("Admin email: ").strip().lower()
    password = getpass.getpass("Admin password: ")
    if not name or not EMAIL_RE.match(email) or not valid_password(password):
        raise SystemExit("Invalid name, email or password (8-72 characters)")
    user = User.query.filter_by(email=email).first()
    if user:
        user.role, user.password_hash = "admin", hash_password(password)
    else:
        db.session.add(User(name=name, email=email,
                            password_hash=hash_password(password), role="admin"))
    db.session.commit()
    print("Admin ready:", email)
if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, debug=False)
