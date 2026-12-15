import os, sqlite3, json, time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional
import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from jose import jwt, JWTError
from pwdlib import PasswordHash
from pydantic import BaseModel, EmailStr, Field

BASE = Path(__file__).resolve().parent.parent
load_dotenv(BASE / ".env")
DB = BASE / "lifebridge.db"
SECRET = os.getenv("JWT_SECRET", "local-dev-only-change-this-secret")
ALGORITHM = "HS256"
EXPIRE = int(os.getenv("JWT_EXPIRE_MINUTES", "720"))
password_hash = PasswordHash.recommended()

app = FastAPI(title="LifeBridge AI API", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"]
)

def connect():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con

def init_db():
    with connect() as con:
        con.executescript("""
        CREATE TABLE IF NOT EXISTS users(
          id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'user', created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sos(
          id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER,
          name TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL,
          location TEXT, latitude REAL, longitude REAL,
          status TEXT NOT NULL DEFAULT 'received', created_at TEXT NOT NULL,
          FOREIGN KEY(user_id) REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS directory(
          id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
          kind TEXT NOT NULL, address TEXT NOT NULL, phone TEXT,
          verified INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS audit(
          id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id INTEGER,
          action TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT NOT NULL
        );
        """)
init_db()

class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class SOSIn(BaseModel):
    category: str = Field(min_length=2, max_length=40)
    description: str = Field(min_length=5, max_length=1000)
    location: Optional[str] = Field(default=None, max_length=200)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    share_location: bool = False

class StatusIn(BaseModel):
    status: str

class DirectoryIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    kind: str
    address: str = Field(min_length=3, max_length=300)
    phone: Optional[str] = Field(default=None, max_length=30)
    verified: bool = False

class AskIn(BaseModel):
    question: str = Field(min_length=3, max_length=1500)
    language: str = "English"

def token_for(user):
    payload = {"sub": str(user["id"]), "role": user["role"],
               "exp": datetime.now(timezone.utc) + timedelta(minutes=EXPIRE)}
    return jwt.encode(payload, SECRET, algorithm=ALGORITHM)

def current_user(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Please sign in.")
    try:
        payload = jwt.decode(authorization[7:], SECRET, algorithms=[ALGORITHM])
        uid = int(payload["sub"])
    except (JWTError, ValueError, KeyError):
        raise HTTPException(401, "Session expired. Please sign in again.")
    with connect() as con:
        user = con.execute("SELECT id,name,email,role FROM users WHERE id=?", (uid,)).fetchone()
    if not user: raise HTTPException(401, "Account not found.")
    return dict(user)

def require_admin(user=Depends(current_user)):
    if user["role"] != "admin": raise HTTPException(403, "Admin access required.")
    return user

def audit(actor, action, details):
    with connect() as con:
        con.execute("INSERT INTO audit(actor_id,action,details,created_at) VALUES(?,?,?,?)",
                    (actor, action, details, datetime.now(timezone.utc).isoformat()))

@app.get("/")
def health():
    return {"service":"LifeBridge AI API","status":"online","notice":"Prototype only; not an emergency service."}

@app.post("/api/auth/register")
def register(data: RegisterIn):
    with connect() as con:
        if con.execute("SELECT id FROM users WHERE email=?", (data.email.lower(),)).fetchone():
            raise HTTPException(409, "An account with this email already exists.")
        cur = con.execute(
            "INSERT INTO users(name,email,password_hash,role,created_at) VALUES(?,?,?,?,?)",
            (data.name.strip(), data.email.lower(), password_hash.hash(data.password),
             "user", datetime.now(timezone.utc).isoformat()))
        user = {"id":cur.lastrowid, "name":data.name.strip(), "email":data.email.lower(), "role":"user"}
    return {"token":token_for(user), "user":user}

@app.post("/api/auth/login")
def login(data: LoginIn):
    with connect() as con:
        row = con.execute("SELECT * FROM users WHERE email=?", (data.email.lower(),)).fetchone()
    if not row or not password_hash.verify(data.password, row["password_hash"]):
        raise HTTPException(401, "Email or password is incorrect.")
    user = {"id":row["id"],"name":row["name"],"email":row["email"],"role":row["role"]}
    return {"token":token_for(user), "user":user}

@app.get("/api/auth/me")
def me(user=Depends(current_user)): return {"user":user}

@app.post("/api/sos")
def create_sos(data: SOSIn, user=Depends(current_user)):
    lat = data.latitude if data.share_location else None
    lon = data.longitude if data.share_location else None
    loc = data.location if data.share_location else None
    with connect() as con:
        cur = con.execute("""INSERT INTO sos(user_id,name,category,description,location,latitude,longitude,status,created_at)
          VALUES(?,?,?,?,?,?,?,'received',?)""",
          (user["id"],user["name"],data.category,data.description,loc,lat,lon,datetime.now(timezone.utc).isoformat()))
        item_id = cur.lastrowid
    return {"id":item_id,"status":"received","message":"Demo SOS request recorded. This does not contact emergency services."}

@app.get("/api/sos")
def list_sos(user=Depends(current_user)):
    with connect() as con:
        if user["role"] == "admin":
            rows = con.execute("SELECT * FROM sos ORDER BY id DESC LIMIT 200").fetchall()
        else:
            rows = con.execute("SELECT * FROM sos WHERE user_id=? ORDER BY id DESC", (user["id"],)).fetchall()
    return [dict(r) for r in rows]

@app.patch("/api/sos/{item_id}")
def update_sos(item_id: int, data: StatusIn, admin=Depends(require_admin)):
    allowed = {"received","reviewing","volunteer_assigned","resolved","closed"}
    if data.status not in allowed: raise HTTPException(400, "Invalid status.")
    with connect() as con:
        cur = con.execute("UPDATE sos SET status=? WHERE id=?", (data.status,item_id))
    if cur.rowcount == 0: raise HTTPException(404, "SOS request not found.")
    audit(admin["id"], "sos_status_updated", f"request={item_id}; status={data.status}")
    return {"ok":True}

@app.get("/api/directory")
def directory(user=Depends(current_user)):
    with connect() as con:
        rows = con.execute("SELECT * FROM directory WHERE verified=1 ORDER BY kind,name").fetchall()
    return [dict(r) for r in rows]

@app.post("/api/directory")
def add_directory(data: DirectoryIn, admin=Depends(require_admin)):
    with connect() as con:
        cur = con.execute("INSERT INTO directory(name,kind,address,phone,verified,created_at) VALUES(?,?,?,?,?,?)",
          (data.name,data.kind,data.address,data.phone,int(data.verified),datetime.now(timezone.utc).isoformat()))
    audit(admin["id"], "directory_entry_added", f"id={cur.lastrowid}; verified={data.verified}")
    return {"id":cur.lastrowid,"message":"Directory entry saved."}

@app.get("/api/admin/audit")
def get_audit(admin=Depends(require_admin)):
    with connect() as con:
        return [dict(r) for r in con.execute("SELECT * FROM audit ORDER BY id DESC LIMIT 100").fetchall()]

@app.post("/api/ai/guide")
def ai_guide(data: AskIn, user=Depends(current_user)):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if api_key:
        model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
        prompt = (
          "You are a cautious emergency preparedness information assistant. "
          "Give brief, general safety information only. Do not claim to dispatch help, "
          "diagnose, predict disasters, or replace local authorities. For immediate danger, "
          "tell the user to contact local emergency services. Avoid dangerous operational instructions. "
          f"Reply in {data.language}. User question: {data.question}"
        )
        try:
            resp = requests.post(
              f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}",
              json={"contents":[{"parts":[{"text":prompt}]}]},
              timeout=20
            )
            resp.raise_for_status()
            result = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            return {"mode":"gemini","label":"AI-generated guidance — verify with official responders","answer":result}
        except Exception:
            pass
    q = data.question.lower()
    if "earthquake" in q:
        answer = "During shaking, drop, cover and hold on. Stay away from windows. When shaking stops, move carefully to a safer open area if needed and follow local authority updates."
    elif "flood" in q:
        answer = "Move away from floodwater and avoid walking or driving through it. Move to higher ground when safe, follow official evacuation instructions, and keep essential medicines and documents ready."
    elif "fire" in q:
        answer = "Raise the alarm, leave by a safe exit, stay low if there is smoke, and do not use lifts. Once outside, stay out and contact emergency services."
    elif "medical" in q or "injury" in q:
        answer = "For a serious or life-threatening medical emergency, call emergency services immediately and follow the dispatcher’s instructions. Do not move someone with a possible serious neck or back injury unless there is immediate danger."
    else:
        answer = "If anyone is in immediate danger, contact local emergency services now. Move to a safer place if possible, follow official local instructions, and share only verified information."
    return {"mode":"demo","label":"Built-in demo guidance — not an AI diagnosis or emergency response","answer":answer}
