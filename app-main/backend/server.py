from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import logging
import uuid
import csv
import io
import json
import random
import asyncio
import smtplib
import ssl
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Literal
from contextlib import asynccontextmanager

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, status, Query, UploadFile, File
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.cors import CORSMiddleware

from pydantic import BaseModel, Field, EmailStr, ConfigDict
import hmac as _hmac
import hashlib as _hashlib
import httpx as _httpx

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("bizleap")

# ---- DB ----
try:
    import supabase
except ImportError:
    supabase = None

supabase_url = os.environ.get('SUPABASE_URL', '')
supabase_key = os.environ.get('SUPABASE_KEY', '')
_sb = supabase.create_client(supabase_url, supabase_key) if supabase and supabase_url and supabase_key else None


def require_supabase_client():
    if _sb is None:
        raise RuntimeError(
            "Supabase is not configured. Install the supabase package and set "
            "SUPABASE_URL and SUPABASE_KEY."
        )
    return _sb

class CollectionWrapper:
    def __init__(self, table_name):
        self.table_name = table_name

    async def find_one(self, query: dict, projection: dict = None):
        client = require_supabase_client()
        q = client.table(self.table_name).select("*")
        for k, v in query.items():
            if k == "_id": continue
            q = q.eq(k, v)
        try:
            res = q.limit(1).execute()
            return res.data[0] if res.data else None
        except Exception as e:
            logging.warning(f"find_one failed on {self.table_name}: {e}")
            return None

    async def insert_one(self, doc: dict):
        client = require_supabase_client()
        if "_id" in doc:
            doc = {k: v for k, v in doc.items() if k != "_id"}
        try:
            client.table(self.table_name).insert(doc).execute()
        except Exception as e:
            logging.warning(f"insert_one failed on {self.table_name}: {e}")
        return type("Res", (), {"inserted_id": doc.get("id")})

    async def insert_many(self, docs: list):
        client = require_supabase_client()
        for doc in docs:
            if "_id" in doc:
                doc.pop("_id")
        try:
            client.table(self.table_name).insert(docs).execute()
        except Exception as e:
            logging.warning(f"insert_many failed on {self.table_name}: {e}")
        return type("Res", (), {"inserted_ids": [d.get("id", "") for d in docs]})

    async def update_one(self, query: dict, update: dict, upsert: bool = False):
        client = require_supabase_client()
        upd = update.get("$set", update)
        try:
            if upsert:
                existing = await self.find_one(query)
                if existing:
                    q = client.table(self.table_name).update(upd)
                    for k, v in query.items():
                        if k == "_id": continue
                        q = q.eq(k, v)
                    q.execute()
                else:
                    doc = {**query, **upd}
                    doc.setdefault("id", gen_id())
                    client.table(self.table_name).insert(doc).execute()
            else:
                q = client.table(self.table_name).update(upd)
                for k, v in query.items():
                    if k == "_id": continue
                    q = q.eq(k, v)
                q.execute()
        except Exception as e:
            logging.warning(f"update_one failed on {self.table_name}: {e}")
        return type("Res", (), {"modified_count": 1})

    def find(self, query: dict, projection: dict = None):
        return CursorWrapper(self.table_name, query)

    async def count_documents(self, query: dict):
        client = require_supabase_client()
        q = client.table(self.table_name).select("*", count="exact")
        for k, v in query.items():
            if k == "_id": continue
            q = q.eq(k, v)
        try:
            res = q.limit(1).execute()
            return res.count if res.count is not None else 0
        except Exception as e:
            logging.warning(f"count_documents failed on {self.table_name}: {e}")
            return 0

class CursorWrapper:
    def __init__(self, table_name, query):
        self.table_name = table_name
        self.query = query
        self._sort = None

    def sort(self, field, direction):
        self._sort = (field, direction == 1)
        return self

    async def to_list(self, length: int):
        client = require_supabase_client()
        q = client.table(self.table_name).select("*")
        for k, v in self.query.items():
            if k == "_id": continue
            q = q.eq(k, v)
        if self._sort:
            q = q.order(self._sort[0], desc=not self._sort[1])
        q = q.limit(length)
        try:
            res = q.execute()
            return res.data
        except Exception as e:
            logging.warning(f"to_list failed on {self.table_name}: {e}")
            return []

class DBWrapper:
    @property
    def users(self): return CollectionWrapper("users")
    @property
    def password_reset_tokens(self): return CollectionWrapper("password_reset_tokens")
    @property
    def payment_transactions(self): return CollectionWrapper("payment_transactions")
    @property
    def brands(self): return CollectionWrapper("brands")
    @property
    def ai_jobs(self): return CollectionWrapper("ai_jobs")
    @property
    def campaigns(self): return CollectionWrapper("campaigns")
    @property
    def campaign_stats(self): return CollectionWrapper("campaign_stats")
    @property
    def ad_copies(self): return CollectionWrapper("ad_copies")
    @property
    def leads(self): return CollectionWrapper("leads")
    @property
    def notifications(self): return CollectionWrapper("notifications")
    @property
    def ad_runs(self): return CollectionWrapper("ad_runs")

db = DBWrapper()

# ---- App ----
@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        require_supabase_client()
    except RuntimeError as e:
        logger.error(f"Startup Warning: {e}")
        logger.error("The app will start, but database operations will fail until configured.")
        yield
        return

    admin_email = (os.environ.get("ADMIN_EMAIL") or "").lower().strip()
    admin_password = os.environ.get("ADMIN_PASSWORD") or ""
    if not admin_email or not admin_password:
        logger.warning("ADMIN_EMAIL/ADMIN_PASSWORD not configured; skipping admin bootstrap")
    else:
        existing = await db.users.find_one({"email": admin_email})
        admin_doc = {
            "name": "Bizleap Admin",
            "email": admin_email,
            "phone": "",
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "is_verified": True,
            "otp": None,
            "otp_expires_at": None,
            "subscription": None,
            "onboarding_completed": True,
            "brand_id": None,
        }
        if existing:
            await db.users.update_one({"id": existing["id"]}, {"$set": admin_doc})
        else:
            admin_doc["id"] = gen_id()
            admin_doc["created_at"] = now_iso()
            await db.users.insert_one(admin_doc)
    yield

app = FastAPI(title="Bizleap API", lifespan=lifespan)

def parse_cors_origins() -> list[str]:
    raw = os.environ.get("CORS_ORIGINS", "")
    if raw:
        return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
    return [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:8000",
    ]


CORS_ORIGINS = parse_cors_origins()

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    import traceback
    import logging
    logging.error(f"Unhandled exception: {exc}\n{traceback.format_exc()}")
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal Server Error"},
    )

api_router = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"
ACCESS_MIN = 60 * 24  # 1 day for app convenience
REFRESH_DAYS = 7


def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


# ---- Helpers ----
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(uid: str, email: str, role: str) -> str:
    return jwt.encode({
        "sub": uid, "email": email, "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_MIN),
        "type": "access",
    }, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def create_refresh_token(uid: str) -> str:
    return jwt.encode({
        "sub": uid, "exp": datetime.now(timezone.utc) + timedelta(days=REFRESH_DAYS),
        "type": "refresh",
    }, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def gen_id() -> str:
    return str(uuid.uuid4())


def public_user(u: dict) -> dict:
    return {
        "id": u["id"],
        "name": u.get("name"),
        "email": u.get("email"),
        "phone": u.get("phone"),
        "role": u.get("role", "user"),
        "is_verified": u.get("is_verified", False),
        "subscription": u.get("subscription"),
        "onboarding_completed": u.get("onboarding_completed", False),
        "brand_id": u.get("brand_id"),
        "created_at": u.get("created_at"),
    }


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        u = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
        if not u:
            raise HTTPException(status_code=401, detail="User not found")
        return u
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return user


def set_auth_cookies(resp: Response, access: str, refresh: str):
    resp.set_cookie("access_token", access, httponly=True, secure=False, samesite="lax",
                    max_age=ACCESS_MIN * 60, path="/")
    resp.set_cookie("refresh_token", refresh, httponly=True, secure=False, samesite="lax",
                    max_age=REFRESH_DAYS * 86400, path="/")


# ---- Schemas ----
class RegisterIn(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    password: str = Field(min_length=6)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class OTPVerifyIn(BaseModel):
    email: EmailStr
    otp: str


class BrandStep1(BaseModel):
    name: str
    industry: str
    description: Optional[str] = ""
    website: Optional[str] = ""


class BrandStep2(BaseModel):
    target_cities: List[str]
    age_range: str
    gender: str
    interests: List[str]
    primary_goal: str  # leads, sales, awareness
    monthly_budget: float


class BrandStep3(BaseModel):
    reference_companies: List[str]
    ad_style_preference: str  # bold, minimal, story, premium


class BrandStep4(BaseModel):
    logo_url: Optional[str] = None
    product_images: List[str] = []


class CampaignIn(BaseModel):
    name: str
    objective: str  # leads/sales/awareness
    daily_budget: float
    target_cities: List[str]
    creatives: List[dict] = []  # [{image, headline, body}]


class CampaignActionIn(BaseModel):
    action: Literal["launch", "pause", "resume"]


class LeadStatusIn(BaseModel):
    status: Literal["new", "contacted", "qualified", "converted", "lost"]


class AdCopyGenIn(BaseModel):
    brand_id: Optional[str] = None
    product: str
    audience: str
    tone: str = "energetic"


class CreativeGenIn(BaseModel):
    brand_id: Optional[str] = None
    prompt: str


class CompetitorAnalysisIn(BaseModel):
    competitors: List[str]
    industry: str


class CompetitorAnalysisManualIn(BaseModel):
    your_brand: str
    competitors: List[str]
    industry: str
    region: str = "India"


class CheckoutIn(BaseModel):
    plan: Literal["starter", "standard", "growth"]


class SocialPostGenIn(BaseModel):
    brand_id: Optional[str] = None
    product: str
    platform: Literal["instagram", "linkedin", "twitter"] = "instagram"
    tone: str = "engaging"
    topic: str = ""


class LandingPageGenIn(BaseModel):
    brand_id: Optional[str] = None
    product: str
    audience: str
    goal: str = "signups"  # signups, sales, awareness


class EmailSequenceGenIn(BaseModel):
    brand_id: Optional[str] = None
    product: str
    audience: str
    sequence_type: str = "welcome"  # welcome, nurture, launch, re-engagement


class BrandVoiceGenIn(BaseModel):
    brand_id: Optional[str] = None
    brand_name: str
    industry: str
    values: List[str] = []
    target_audience: str = ""


class ImageVariationsIn(BaseModel):
    brand_id: Optional[str] = None
    prompt: str
    style: str = "modern"  # minimal, bold, festive, premium, tech, modern


class AdRunIn(BaseModel):
    campaign_id: Optional[str] = None
    name: str
    objective: str = "leads"  # leads, sales, awareness
    daily_budget: float = 500.0
    target_cities: List[str] = []
    creative_headline: str = ""
    creative_body: str = ""
    creative_image_url: Optional[str] = None
    duration_days: int = 7
    platform: str = "meta"  # meta, google, instagram


class AdRunActionIn(BaseModel):
    action: Literal["start", "pause", "resume", "stop"]


# ---- Static plans ----
PLANS = {
    "starter": {"id": "starter", "name": "Starter", "price": 1999, "leads_limit": 100,
                "features": ["1 Brand", "2 Campaigns/mo", "AI Ad Copy", "Lead Scoring",
                             "Email Support"]},
    "standard": {"id": "standard", "name": "Standard", "price": 4999, "leads_limit": 500,
                 "features": ["3 Brands", "10 Campaigns/mo", "AI Creatives",
                              "Competitor Analysis", "WhatsApp Alerts", "Priority Support"]},
    "growth": {"id": "growth", "name": "Growth", "price": 9999, "leads_limit": 2000,
               "features": ["Unlimited Brands", "Unlimited Campaigns", "All AI Features",
                            "Dedicated Account Manager", "Custom Reports", "API Access"]},
}


# =============== EMAIL OTP ===============
async def send_email_otp(email: str, otp: str, name: str = ""):
    """Send OTP via Gmail SMTP (or log to console in dev mode)."""
    smtp_host = os.environ.get("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.environ.get("SMTP_PORT", "587"))
    smtp_user = os.environ.get("SMTP_USER", "")
    smtp_password = os.environ.get("SMTP_PASSWORD", "")
    smtp_from = os.environ.get("SMTP_FROM", smtp_user)

    if not smtp_user or not smtp_password:
        logger.info(f"[OTP-DEV] Email: {email} | OTP: {otp} | (No SMTP configured — console only)")
        return {"sent": False, "dev": True, "otp": otp}

    subject = f"Your Bizleap Verification Code: {otp}"
    html_body = f"""
    <div style="font-family: Inter, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px; background: #fafafa; border-radius: 12px;">
      <div style="background: #0A0A0B; color: white; padding: 20px 24px; border-radius: 8px; margin-bottom: 24px;">
        <span style="font-weight: 900; font-size: 20px; letter-spacing: -0.5px;">B Bizleap</span>
      </div>
      <h2 style="font-size: 22px; font-weight: 700; color: #111; margin: 0 0 8px;">Verify your email</h2>
      <p style="color: #555; font-size: 14px; margin: 0 0 24px;">Hi {name or 'there'}, use the code below to verify your Bizleap account. This code expires in 10 minutes.</p>
      <div style="background: white; border: 2px solid #e4e4e7; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 24px;">
        <div style="font-size: 40px; font-weight: 900; letter-spacing: 12px; color: #0A0A0B; font-family: monospace;">{otp}</div>
      </div>
      <p style="color: #999; font-size: 12px;">If you didn't request this, you can safely ignore this email.</p>
    </div>
    """
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"Bizleap <{smtp_from}>"
        msg["To"] = email
        msg.attach(MIMEText(html_body, "html"))

        context = ssl.create_default_context()
        loop = asyncio.get_event_loop()
        def _send():
            with smtplib.SMTP(smtp_host, smtp_port) as server:
                server.ehlo()
                server.starttls(context=context)
                server.login(smtp_user, smtp_password)
                server.sendmail(smtp_from, email, msg.as_string())
        await loop.run_in_executor(None, _send)
        logger.info(f"[OTP-EMAIL] Sent to {email}")
        return {"sent": True}
    except Exception as e:
        logger.error(f"[OTP-EMAIL] Failed for {email}: {e}")
        return {"sent": False, "error": str(e)}


# =============== AUTH ===============
@api_router.post("/auth/register")
async def register(payload: RegisterIn, response: Response):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    uid = gen_id()
    otp = f"{random.randint(100000, 999999)}"
    doc = {
        "id": uid, "name": payload.name, "email": email, "phone": payload.phone,
        "password_hash": hash_password(payload.password),
        "role": "user", "is_verified": False,  # requires OTP verification
        "otp": otp, "otp_expires_at": (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat(),
        "subscription": None, "onboarding_completed": False, "brand_id": None,
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    access = create_access_token(uid, email, "user")
    refresh = create_refresh_token(uid)
    set_auth_cookies(response, access, refresh)
    # Send OTP email (async, non-blocking)
    email_result = await send_email_otp(email, otp, payload.name)
    otp_dev = otp if not email_result.get("sent") else None  # only return in dev mode
    logger.info(f"[OTP] {email}: {otp}")
    return {"user": public_user(doc), "otp_dev": otp_dev, "access_token": access, "requires_verification": True}


@api_router.post("/auth/login")
async def login(payload: LoginIn, response: Response):
    email = payload.email.lower().strip()
    u = await db.users.find_one({"email": email})
    if not u or not verify_password(payload.password, u["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    access = create_access_token(u["id"], email, u.get("role", "user"))
    refresh = create_refresh_token(u["id"])
    set_auth_cookies(response, access, refresh)
    return {"user": public_user(u), "access_token": access}


@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"ok": True}


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return public_user(user)


@api_router.post("/auth/verify-otp")
async def verify_otp(payload: OTPVerifyIn, user: dict = Depends(get_current_user)):
    if user.get("otp") != payload.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    exp = user.get("otp_expires_at")
    if exp and datetime.fromisoformat(exp) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="OTP has expired")
    await db.users.update_one({"id": user["id"]}, {"$set": {"is_verified": True}})
    return {"verified": True}


@api_router.post("/auth/send-otp")
async def resend_otp(user: dict = Depends(get_current_user)):
    """Resend OTP to the user's email."""
    if user.get("is_verified"):
        return {"ok": True, "message": "Already verified"}
    otp = f"{random.randint(100000, 999999)}"
    await db.users.update_one({"id": user["id"]}, {"$set": {
        "otp": otp,
        "otp_expires_at": (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    }})
    email_result = await send_email_otp(user["email"], otp, user.get("name", ""))
    otp_dev = otp if not email_result.get("sent") else None
    return {"ok": True, "otp_dev": otp_dev}


@api_router.post("/auth/forgot-password")
async def forgot_password(payload: dict):
    import secrets
    email = (payload.get("email") or "").lower().strip()
    u = await db.users.find_one({"email": email})
    if not u:
        return {"ok": True}  # don't leak
    token = secrets.token_urlsafe(24)
    await db.password_reset_tokens.insert_one({
        "token": token, "user_id": u["id"],
        "expires_at": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(),
        "used": False,
    })
    logger.info(f"[RESET-LINK] {email}: token={token}")
    return {"ok": True, "token_dev": token}


@api_router.post("/auth/reset-password")
async def reset_password(payload: dict):
    token = payload.get("token")
    new_password = payload.get("password")
    if not token or not new_password or len(new_password) < 6:
        raise HTTPException(status_code=400, detail="Invalid request")
    rec = await db.password_reset_tokens.find_one({"token": token, "used": False})
    if not rec:
        raise HTTPException(status_code=400, detail="Invalid or used token")
    if datetime.fromisoformat(rec["expires_at"]) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Token expired")
    await db.users.update_one({"id": rec["user_id"]}, {"$set": {"password_hash": hash_password(new_password)}})
    await db.password_reset_tokens.update_one({"token": token}, {"$set": {"used": True}})
    return {"ok": True}


# =============== PLANS / SUBSCRIPTION (MOCK CHECKOUT) ===============
@api_router.get("/plans")
async def get_plans():
    return list(PLANS.values())


class CheckoutSessionIn(BaseModel):
    plan: Literal["starter", "standard", "growth"]
    origin_url: str


@api_router.post("/checkout/session")
async def create_checkout_session(payload: CheckoutSessionIn, user: dict = Depends(get_current_user)):
    """Mock checkout session — simulates a payment flow without real Stripe."""
    plan = PLANS.get(payload.plan)
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid plan")

    session_id = f"mock_sess_{uuid.uuid4().hex[:16]}"
    origin = payload.origin_url.rstrip("/")
    # Redirect back to billing with mock session_id that we'll resolve instantly
    success_url = f"{origin}/app/billing?session_id={session_id}"

    await db.payment_transactions.insert_one({
        "id": gen_id(),
        "session_id": session_id,
        "user_id": user["id"],
        "plan": plan["id"],
        "amount": float(plan["price"]),
        "currency": "inr",
        "metadata": {"plan": plan["id"], "user_id": user["id"]},
        "payment_status": "pending",
        "created_at": now_iso(),
    })
    # In mock mode, return the success URL directly (auto-confirm in status check)
    return {"url": success_url, "session_id": session_id, "mock": True}


@api_router.get("/checkout/status/{session_id}")
async def check_checkout_status(session_id: str, user: dict = Depends(get_current_user)):
    """Mock checkout status — auto-confirms mock sessions as paid."""
    tx = await db.payment_transactions.find_one({"session_id": session_id, "user_id": user["id"]})
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")

    if tx.get("payment_status") != "paid":
        plan = PLANS.get(tx["plan"])
        if plan:
            sub = {
                "plan": plan["id"], "name": plan["name"], "price": plan["price"],
                "leads_limit": plan["leads_limit"], "active": True,
                "started_at": now_iso(),
                "renews_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
                "payment_id": session_id,
            }
            await db.users.update_one({"id": user["id"]}, {"$set": {"subscription": sub}})
            await db.payment_transactions.update_one({"session_id": session_id}, {
                "$set": {"payment_status": "paid", "status": "complete", "paid_at": now_iso()}
            })

    return {"status": "complete", "payment_status": "paid",
            "amount_total": tx["amount"], "currency": tx["currency"], "mock": True}


@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    """Handle Stripe webhook callbacks and reject malformed payloads cleanly."""
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid Stripe webhook payload")

    event_type = payload.get("type")
    data = (payload.get("data") or {}).get("object") or {}
    session_id = data.get("id") or data.get("checkout_session")

    if event_type == "checkout.session.completed" and session_id:
        tx = await db.payment_transactions.find_one({"session_id": session_id})
        if tx:
            plan = PLANS.get(tx.get("plan"))
            if plan:
                sub = {
                    "plan": plan["id"], "name": plan["name"], "price": plan["price"],
                    "leads_limit": plan["leads_limit"], "active": True,
                    "started_at": now_iso(),
                    "renews_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
                    "payment_id": session_id,
                }
                await db.users.update_one({"id": tx["user_id"]}, {"$set": {"subscription": sub}})
                await db.payment_transactions.update_one({"session_id": session_id}, {
                    "$set": {"payment_status": "paid", "status": "complete", "paid_at": now_iso()}
                })
    return {"received": True}


# Legacy mocked endpoint kept for tests / fallback
@api_router.post("/checkout")
async def checkout_legacy(payload: CheckoutIn, user: dict = Depends(get_current_user)):
    plan = PLANS.get(payload.plan)
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid plan")
    sub = {
        "plan": plan["id"], "name": plan["name"], "price": plan["price"],
        "leads_limit": plan["leads_limit"], "active": True,
        "started_at": now_iso(),
        "renews_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
        "payment_id": f"pay_mock_{uuid.uuid4().hex[:10]}",
    }
    await db.users.update_one({"id": user["id"]}, {"$set": {"subscription": sub}})
    return {"ok": True, "subscription": sub}


# =============== BRAND ONBOARDING ===============
async def upsert_brand(user_id: str, update: dict):
    existing = await db.brands.find_one({"user_id": user_id})
    if existing:
        await db.brands.update_one({"id": existing["id"]}, {"$set": update})
        return existing["id"]
    bid = gen_id()
    doc = {"id": bid, "user_id": user_id, "created_at": now_iso(), **update}
    await db.brands.insert_one(doc)
    await db.users.update_one({"id": user_id}, {"$set": {"brand_id": bid}})
    return bid


@api_router.post("/brand/step1")
async def brand_step1(payload: BrandStep1, user: dict = Depends(get_current_user)):
    bid = await upsert_brand(user["id"], {**payload.model_dump(), "onboarding_step": 1})
    return {"brand_id": bid}


@api_router.post("/brand/step2")
async def brand_step2(payload: BrandStep2, user: dict = Depends(get_current_user)):
    bid = await upsert_brand(user["id"], {**payload.model_dump(), "onboarding_step": 2})
    return {"brand_id": bid}


@api_router.post("/brand/step3")
async def brand_step3(payload: BrandStep3, user: dict = Depends(get_current_user)):
    bid = await upsert_brand(user["id"], {**payload.model_dump(), "onboarding_step": 3})
    # Queue an AI competitor analysis job
    job_id = gen_id()
    await db.ai_jobs.insert_one({
        "id": job_id, "user_id": user["id"], "brand_id": bid,
        "type": "competitor_analysis", "status": "queued", "progress": 0,
        "created_at": now_iso(),
        "input": {"competitors": payload.reference_companies,
                  "industry": (await db.brands.find_one({"id": bid}, {"_id": 0}))["industry"]},
        "result": None,
    })
    asyncio.create_task(run_competitor_analysis_job(job_id))
    return {"brand_id": bid, "job_id": job_id}


@api_router.post("/brand/step4")
async def brand_step4(payload: BrandStep4, user: dict = Depends(get_current_user)):
    bid = await upsert_brand(user["id"], {**payload.model_dump(), "onboarding_step": 4})
    await db.users.update_one({"id": user["id"]}, {"$set": {"onboarding_completed": True}})
    return {"brand_id": bid, "onboarding_completed": True}


@api_router.get("/brand")
async def get_brand(user: dict = Depends(get_current_user)):
    b = await db.brands.find_one({"user_id": user["id"]}, {"_id": 0})
    return b or {}


# =============== AI ===============
async def llm_complete(session_id: str, system: str, user_text: str,
                       provider="openai", model="gpt-4o-mini", max_tokens=2048) -> str:
    """Call OpenAI API directly for text completions."""
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY not configured")
    
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user_text}
        ],
        "max_tokens": max_tokens
    }
    async with _httpx.AsyncClient(timeout=60.0) as cl:
        response = await cl.post("https://api.openai.com/v1/chat/completions", headers=headers, json=payload)
        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"]


def extract_json(text: str) -> dict:
    try:
        return json.loads(text)
    except Exception:
        # Try to find JSON block
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1:
            try:
                return json.loads(text[start:end + 1])
            except Exception:
                pass
        start = text.find("[")
        end = text.rfind("]")
        if start != -1 and end != -1:
            try:
                return {"items": json.loads(text[start:end + 1])}
            except Exception:
                pass
    return {}


async def run_competitor_analysis_job(job_id: str):
    try:
        await db.ai_jobs.update_one({"id": job_id}, {"$set": {"status": "running", "progress": 10}})
        job = await db.ai_jobs.find_one({"id": job_id})
        inp = job["input"]
        your_brand = inp.get("your_brand", "Your Brand")
        competitors_str = ", ".join(inp.get("competitors", []))
        industry = inp.get("industry", "")
        region = inp.get("region", "India")

        sys_msg = (
            "You are a world-class performance marketing strategist and competitive intelligence expert. "
            "You produce deep, actionable, data-informed competitor analysis for digital marketers. "
            "Output ONLY valid JSON — no markdown, no explanation outside the JSON."
        )

        await db.ai_jobs.update_one({"id": job_id}, {"$set": {"progress": 20}})

        user_text = (
            f"Conduct a full competitive analysis for '{your_brand}' in the '{industry}' industry ({region} market).\n"
            f"Competitors to analyze: {competitors_str}.\n\n"
            "Return a single JSON object with these exact keys:\n"
            "1. 'summary': string — 2-sentence executive summary of the competitive landscape.\n"
            "2. 'insights': array of 8 objects — each with 'point' (string, actionable insight about what competitors are doing) and 'impact' (one of: 'high', 'medium', 'low').\n"
            "3. 'swot': object with keys 'strengths', 'weaknesses', 'opportunities', 'threats' — each an array of 4 strings about the competitive landscape.\n"
            "4. 'ad_angles': array of 6 objects — each with 'angle' (string, the core message angle), 'rationale' (string, 1 sentence why this works against these competitors), 'tone' (one of: urgency, premium, empathetic, playful, authoritative, social_proof).\n"
            "5. 'headline_suggestions': array of 8 objects — each with 'headline' (string, max 60 chars), 'ctr_tier' (one of: 'high', 'medium', 'low'), 'why' (string, max 60 chars, reason for CTR tier).\n"
            "6. 'primary_text_suggestions': array of 5 objects — each with 'copy' (string, 2-3 sentences of full ad body copy), 'angle' (string, the angle being used), 'cta' (string, the call-to-action text, max 25 chars).\n"
            "7. 'positioning_gap': string — 1 paragraph describing exactly where and how your brand should position itself to win against these specific competitors.\n"
            "8. 'recommended_tone': string — one of: urgency, premium, empathetic, playful, authoritative, social_proof — with a 1-sentence explanation appended after a colon.\n"
            "9. 'next_actions': array of 3 objects — each with 'action' (string, concrete next step), 'priority' (one of: 'immediate', 'this_week', 'this_month'), 'expected_outcome' (string, what this achieves).\n"
            "Return ONLY valid JSON, no markdown fences, no extra text."
        )

        await db.ai_jobs.update_one({"id": job_id}, {"$set": {"progress": 40}})
        try:
            result_text = await llm_complete(
                f"competitor-{job_id}", sys_msg, user_text,
                model=os.environ.get("OPENAI_TEXT_MODEL", "gpt-4o-mini")
            )
        except Exception as e:
            logger.warning(f"competitor analysis LLM call failed, using structured fallback: {e}")
            result_text = "{}"
        await db.ai_jobs.update_one({"id": job_id}, {"$set": {"progress": 80}})
        parsed = extract_json(result_text)

        if not parsed or "insights" not in parsed:
            parsed = {
                "summary": f"The {industry} market in {region} is competitive, with {competitors_str} focusing on aggressive pricing and digital presence. {your_brand} has clear opportunities to differentiate on quality and service.",
                "insights": [
                    {"point": "Competitors heavily invest in paid social with urgency-driven creative", "impact": "high"},
                    {"point": "Local trust signals (reviews, testimonials) drive conversion significantly", "impact": "high"},
                    {"point": "Video creatives outperform static ads by ~40% in this space", "impact": "high"},
                    {"point": "Limited-time offers are a core tactic across all competitors", "impact": "medium"},
                    {"point": "Founder-led content increases CTR by 2-3x for smaller brands", "impact": "medium"},
                    {"point": "Mobile-first creative is non-negotiable in this market", "impact": "high"},
                    {"point": "Retargeting audiences convert 5x better than cold audiences", "impact": "medium"},
                    {"point": "Competitor ad frequency is high — differentiation is critical", "impact": "low"},
                ],
                "swot": {
                    "strengths": ["Strong product quality", "Agile team", "Niche expertise", "Customer-first approach"],
                    "weaknesses": ["Lower brand awareness", "Smaller ad budget", "Limited social proof", "Narrower distribution"],
                    "opportunities": ["Underserved micro-segments", "Rising digital ad adoption", "Content marketing gap", "Partnership potential"],
                    "threats": ["Aggressive competitor pricing", "Platform algorithm changes", "Rising CPMs", "Customer churn risk"],
                },
                "ad_angles": [
                    {"angle": "Save Time", "rationale": "Competitors focus on price — time-saving differentiates powerfully.", "tone": "urgency"},
                    {"angle": "Premium Quality", "rationale": "Position above commodity players with proof of quality.", "tone": "premium"},
                    {"angle": "Local & Trusted", "rationale": "Build regional credibility competitors lack.", "tone": "social_proof"},
                    {"angle": "Easy Onboarding", "rationale": "Address the #1 friction point in this category.", "tone": "empathetic"},
                    {"angle": "Results Guaranteed", "rationale": "Reduce risk perception vs. alternatives.", "tone": "authoritative"},
                    {"angle": "Join the Movement", "rationale": "Community angle creates FOMO at low cost.", "tone": "social_proof"},
                ],
                "headline_suggestions": [
                    {"headline": f"Stop Losing to {competitors_str.split(',')[0].strip()}", "ctr_tier": "high", "why": "Direct competitor callout"},
                    {"headline": "Grow 3x Faster Starting Today", "ctr_tier": "high", "why": "Specific outcome + urgency"},
                    {"headline": f"{your_brand}: Built for {region} Businesses", "ctr_tier": "medium", "why": "Local relevance signal"},
                    {"headline": "The Smarter Alternative Is Here", "ctr_tier": "high", "why": "Implied competitor comparison"},
                    {"headline": "Your Best Results Start Now", "ctr_tier": "medium", "why": "Action-oriented and optimistic"},
                    {"headline": "Done-For-You Marketing That Works", "ctr_tier": "medium", "why": "Ease + outcome promise"},
                    {"headline": "Trusted by 1000+ Businesses", "ctr_tier": "medium", "why": "Social proof anchor"},
                    {"headline": "Try Free — See Results in 7 Days", "ctr_tier": "high", "why": "Risk reversal + timeframe"},
                ],
                "primary_text_suggestions": [
                    {"copy": f"Tired of spending on ads that don't convert? {your_brand} gives you the edge your competitors don't want you to have. Join 1000+ businesses already winning.", "angle": "competitive", "cta": "Start Free Trial"},
                    {"copy": f"In {region}'s fastest-growing market, the difference between winning and losing is your marketing. {your_brand} puts you ahead — fast.", "angle": "urgency", "cta": "Get Started"},
                    {"copy": f"While competitors cut corners, {your_brand} delivers premium results at a price that makes sense. See the difference in your first 7 days.", "angle": "premium", "cta": "Book a Demo"},
                    {"copy": f"Real results. Real businesses. Real {region} growth. {your_brand} is the partner your competitors don't want you to have.", "angle": "social_proof", "cta": "See Case Studies"},
                    {"copy": f"You've tried the rest — now try the best. {your_brand} was built specifically for {industry} businesses in {region} who are serious about growth.", "angle": "authoritative", "cta": "Claim Your Spot"},
                ],
                "positioning_gap": f"Your brand should own the 'trusted local expert' position in the {industry} space. While competitors compete on price and volume, {your_brand} can win by combining deep {region} market knowledge with superior customer outcomes. Focus your messaging on specific, measurable results that competitors can't credibly claim.",
                "recommended_tone": "authoritative: Your competitors are noisy — cut through with confident, results-backed messaging that establishes your brand as the category leader.",
                "next_actions": [
                    {"action": f"Launch a head-to-head comparison landing page: '{your_brand} vs {competitors_str.split(',')[0].strip()}'", "priority": "immediate", "expected_outcome": "Capture high-intent searchers already evaluating alternatives"},
                    {"action": "Build a retargeting campaign using the top 3 headline variants", "priority": "this_week", "expected_outcome": "3-5x improvement in conversion rate from warm audiences"},
                    {"action": "Create a video testimonial series from existing customers in the top 2 target cities", "priority": "this_month", "expected_outcome": "40-60% lift in social proof credibility and organic reach"},
                ],
            }

        await db.ai_jobs.update_one({"id": job_id}, {
            "$set": {"status": "completed", "progress": 100, "result": parsed,
                     "completed_at": now_iso()}
        })
    except Exception as e:
        logger.exception("competitor analysis failed")
        await db.ai_jobs.update_one({"id": job_id}, {
            "$set": {"status": "failed", "error": str(e), "progress": 100}
        })


@api_router.post("/ai/competitor-analysis")
async def trigger_competitor_analysis(
    payload: CompetitorAnalysisManualIn, user: dict = Depends(get_current_user)
):
    """Manually trigger a competitor analysis job and return job_id for polling."""
    if not payload.competitors:
        raise HTTPException(status_code=400, detail="At least one competitor is required")
    if len(payload.competitors) > 10:
        raise HTTPException(status_code=400, detail="Maximum 10 competitors allowed")

    job_id = gen_id()
    brand = await db.brands.find_one({"user_id": user["id"]}, {"_id": 0})
    await db.ai_jobs.insert_one({
        "id": job_id,
        "user_id": user["id"],
        "brand_id": brand["id"] if brand else None,
        "type": "competitor_analysis",
        "status": "queued",
        "progress": 0,
        "created_at": now_iso(),
        "input": {
            "your_brand": payload.your_brand,
            "competitors": payload.competitors,
            "industry": payload.industry,
            "region": payload.region,
        },
        "result": None,
    })
    asyncio.create_task(run_competitor_analysis_job(job_id))
    return {"job_id": job_id, "status": "queued"}


@api_router.get("/ai/competitor-analyses")
async def list_competitor_analyses(user: dict = Depends(get_current_user)):
    """Return all past competitor analysis jobs for this user."""
    jobs = await db.ai_jobs.find(
        {"user_id": user["id"], "type": "competitor_analysis"},
        {"_id": 0}
    ).sort("created_at", -1).to_list(30)
    return jobs


@api_router.get("/ai/job/{job_id}")
async def get_ai_job(job_id: str, user: dict = Depends(get_current_user)):
    job = await db.ai_jobs.find_one({"id": job_id, "user_id": user["id"]}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@api_router.get("/ai/jobs")
async def list_ai_jobs(user: dict = Depends(get_current_user)):
    jobs = await db.ai_jobs.find({"user_id": user["id"]}, {"_id": 0}) \
        .sort("created_at", -1).to_list(50)
    return jobs


@api_router.post("/ai/ad-copy")
async def gen_ad_copy(payload: AdCopyGenIn, user: dict = Depends(get_current_user)):
    sys_msg = "You are a senior copywriter for performance ads. Output JSON only."
    user_text = (
        f"Write Meta ad copy. Product/Brand: {payload.product}. "
        f"Audience: {payload.audience}. Tone: {payload.tone}.\n"
        "Return JSON with keys: variants (array of 5 objects: "
        "{headline: str (max 40 chars), primary_text: str (max 125 chars), "
        "description: str (max 30 chars, short tagline), "
        "hashtags: array of 3-5 relevant hashtags without # symbol, "
        "cta: str (one of: Learn More, Sign Up, Get Quote, Shop Now, Book Now)}). "
        "Return ONLY valid JSON, no markdown."
    )
    try:
        text = await llm_complete(f"adcopy-{user['id']}", sys_msg, user_text)
        parsed = extract_json(text)
        if "variants" not in parsed:
            parsed = {"variants": [
                {"headline": f"Discover {payload.product}", "primary_text": "Try it today.",
                 "description": "Your next favorite", "hashtags": ["marketing", "ads"],
                 "cta": "Learn More"}
            ]}
    except Exception as e:
        logger.exception("ad copy gen failed")
        parsed = {"variants": [
            {"headline": f"Discover {payload.product}", "primary_text": "Try it today.",
             "description": "Your next favorite", "hashtags": ["marketing", "ads"],
             "cta": "Learn More"}
        ], "error": str(e)}
    try:
        await db.ai_jobs.insert_one({
            "id": gen_id(), "user_id": user["id"], "brand_id": getattr(payload, "brand_id", None),
            "type": "ad_copy", "status": "completed", "progress": 100,
            "created_at": now_iso(), "input": payload.model_dump(), "result": parsed,
            "completed_at": now_iso(),
        })
    except Exception as e:
        logger.warning(f"Failed to save ad copy to history: {e}")
    return parsed


CREATIVE_STYLE_PROMPTS = {
    "minimal": "clean, minimalist design, lots of white space, simple typography, neutral colors",
    "bold": "bold colors, high contrast, large text, impactful, vibrant, energetic",
    "festive": "festive celebration, warm gold and red tones, decorative elements, sparkles, cultural celebration",
    "premium": "luxury feel, dark background, gold accents, elegant typography, sophisticated, high-end",
    "tech": "futuristic, gradient blue-purple, geometric shapes, tech startup aesthetic, modern digital",
    "modern": "contemporary design, clean layout, trendy colors, professional, polished",
}


@api_router.post("/ai/creative")
async def gen_creative(payload: CreativeGenIn, user: dict = Depends(get_current_user)):
    """Generate ad image using OpenAI DALL-E with optional style presets."""
    from openai import AsyncOpenAI
    job_id = gen_id()
    # Check if payload has a style field (from ImageVariationsIn reuse)
    style = getattr(payload, 'style', 'modern') if hasattr(payload, 'style') else 'modern'
    await db.ai_jobs.insert_one({
        "id": job_id, "user_id": user["id"], "brand_id": payload.brand_id,
        "type": "creative_generation", "status": "running", "progress": 30,
        "created_at": now_iso(), "input": payload.model_dump(), "result": None,
    })
    try:
        openai_key = os.environ.get("OPENAI_API_KEY")
        if not openai_key:
            raise RuntimeError("OPENAI_API_KEY not configured")
        client = AsyncOpenAI(api_key=openai_key)
        style_hint = CREATIVE_STYLE_PROMPTS.get(style, CREATIVE_STYLE_PROMPTS["modern"])
        response = await client.images.generate(
            model="dall-e-3",
            prompt=f"A professional, high-quality Meta ad creative image, square 1:1, eye-catching, brand-safe, {style_hint}: {payload.prompt}",
            size="1024x1024",
            quality="standard",
            n=1,
        )
        image_url = response.data[0].url
        await db.ai_jobs.update_one({"id": job_id}, {
            "$set": {"status": "completed", "progress": 100,
                     "result": {"image_url": image_url}, "completed_at": now_iso()}
        })
        return {"job_id": job_id, "image_url": image_url}
    except Exception as e:
        logger.exception("creative gen failed; falling back to placeholder")
        fallback = f"https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=900&q=80"
        await db.ai_jobs.update_one({"id": job_id}, {
            "$set": {"status": "completed", "progress": 100,
                     "result": {"image_url": fallback, "fallback": True, "error": str(e)},
                     "completed_at": now_iso()}
        })
        return {"job_id": job_id, "image_url": fallback, "fallback": True}


@api_router.post("/ai/social-post")
async def gen_social_post(payload: SocialPostGenIn, user: dict = Depends(get_current_user)):
    """Generate platform-specific social media posts."""
    platform_specs = {
        "instagram": "Instagram caption (max 2200 chars). Include 10-15 relevant hashtags at the end. Use emojis sparingly. Include a strong call-to-action. Write in an engaging, visual-focused tone.",
        "linkedin": "LinkedIn post (max 1300 chars). Professional and thought-leadership tone. Use line breaks for readability. Include 3-5 hashtags at the end. No emojis. Include a question to drive engagement.",
        "twitter": "Twitter/X thread of 3-5 tweets (max 280 chars each). Punchy, concise. Use 1-2 hashtags per tweet. Include a hook in the first tweet.",
    }
    sys_msg = "You are a world-class social media strategist and copywriter. Output JSON only."
    user_text = (
        f"Write a {payload.platform} post for: {payload.product}. "
        f"Tone: {payload.tone}. "
        f"{'Topic/angle: ' + payload.topic + '. ' if payload.topic else ''}"
        f"Platform rules: {platform_specs[payload.platform]}\n"
        f"Return JSON with keys: "
        f"posts (array of objects: {{content: str, hashtags: array of str without #}}), "
        f"caption_preview (str, first 150 chars for preview), "
        f"engagement_tip (str, one sentence tip for this post). "
        f"For Instagram/LinkedIn return 1 post. For Twitter return 3-5 tweet-sized posts. "
        f"Return ONLY valid JSON, no markdown."
    )
    try:
        text = await llm_complete(f"social-{user['id']}", sys_msg, user_text)
        parsed = extract_json(text)
        if "posts" not in parsed:
            parsed = {"posts": [{"content": f"Check out {payload.product}! ✨", "hashtags": ["marketing"]}],
                       "caption_preview": f"Check out {payload.product}!",
                       "engagement_tip": "Post during peak hours for maximum reach."}
    except Exception as e:
        logger.exception("social post gen failed")
        parsed = {"posts": [{"content": f"Check out {payload.product}! ✨", "hashtags": ["marketing"]}],
                   "caption_preview": f"Check out {payload.product}!",
                   "engagement_tip": "Post during peak hours for maximum reach.",
                   "error": str(e)}
    await db.ai_jobs.insert_one({
        "id": gen_id(), "user_id": user["id"], "brand_id": payload.brand_id,
        "type": "social_post", "status": "completed", "progress": 100,
        "created_at": now_iso(), "input": payload.model_dump(), "result": parsed,
        "completed_at": now_iso(),
    })
    return parsed


@api_router.post("/ai/landing-page")
async def gen_landing_page(payload: LandingPageGenIn, user: dict = Depends(get_current_user)):
    """Generate landing page copy sections."""
    sys_msg = "You are a conversion-focused landing page copywriter. Output JSON only."
    user_text = (
        f"Write landing page copy for: {payload.product}. "
        f"Target audience: {payload.audience}. Goal: {payload.goal}.\n"
        "Return JSON with keys: "
        "hero_headline (str, max 60 chars, powerful and clear), "
        "hero_subheadline (str, max 120 chars), "
        "cta_text (str, max 25 chars, action-oriented button text), "
        "features (array of 4 objects: {title: str, description: str (max 80 chars), icon_name: str (one of: zap, shield, trending-up, clock, heart, star, check-circle, users)}), "
        "social_proof (str, a trust-building statement), "
        "faq (array of 3 objects: {question: str, answer: str (max 100 chars)}), "
        "closing_headline (str, max 50 chars, urgency-driven). "
        "Return ONLY valid JSON, no markdown."
    )
    try:
        text = await llm_complete(f"landing-{user['id']}", sys_msg, user_text)
        parsed = extract_json(text)
        if "hero_headline" not in parsed:
            parsed = {
                "hero_headline": f"Transform Your Business with {payload.product}",
                "hero_subheadline": "Join thousands of businesses already growing faster.",
                "cta_text": "Get Started Free",
                "features": [{"title": "Fast Setup", "description": "Get started in minutes, not days.", "icon_name": "zap"},
                              {"title": "Secure", "description": "Enterprise-grade security built in.", "icon_name": "shield"},
                              {"title": "Growth", "description": "Scale effortlessly as you grow.", "icon_name": "trending-up"},
                              {"title": "Support", "description": "24/7 dedicated support team.", "icon_name": "heart"}],
                "social_proof": "Trusted by 10,000+ businesses across India.",
                "faq": [{"question": "How does it work?", "answer": "Sign up, configure, and launch in minutes."},
                        {"question": "Is there a free trial?", "answer": "Yes, 14-day free trial with full features."},
                        {"question": "Can I cancel anytime?", "answer": "Absolutely. No lock-in contracts."}],
                "closing_headline": "Start Growing Today"
            }
    except Exception as e:
        logger.exception("landing page gen failed")
        parsed = {
            "hero_headline": f"Transform Your Business with {payload.product}",
            "hero_subheadline": "Join thousands of businesses already growing faster.",
            "cta_text": "Get Started Free",
            "features": [{"title": "Fast Setup", "description": "Get started in minutes.", "icon_name": "zap"}],
            "social_proof": "Trusted by 10,000+ businesses.",
            "faq": [{"question": "How does it work?", "answer": "Sign up and launch in minutes."}],
            "closing_headline": "Start Growing Today",
            "error": str(e)
        }
    await db.ai_jobs.insert_one({
        "id": gen_id(), "user_id": user["id"], "brand_id": payload.brand_id,
        "type": "landing_page", "status": "completed", "progress": 100,
        "created_at": now_iso(), "input": payload.model_dump(), "result": parsed,
        "completed_at": now_iso(),
    })
    return parsed


@api_router.post("/ai/email-sequence")
async def gen_email_sequence(payload: EmailSequenceGenIn, user: dict = Depends(get_current_user)):
    """Generate a 3-email marketing sequence."""
    seq_descriptions = {
        "welcome": "Welcome sequence: Email 1 = warm welcome + value prop, Email 2 = key features/benefits, Email 3 = social proof + soft CTA",
        "nurture": "Nurture sequence: Email 1 = educational content, Email 2 = case study/success story, Email 3 = exclusive offer",
        "launch": "Launch sequence: Email 1 = teaser/announcement, Email 2 = full reveal + benefits, Email 3 = urgency/last chance",
        "re-engagement": "Re-engagement sequence: Email 1 = we miss you, Email 2 = what's new, Email 3 = special comeback offer",
    }
    sys_msg = "You are an expert email marketing copywriter. Output JSON only."
    user_text = (
        f"Write a 3-email marketing sequence for: {payload.product}. "
        f"Audience: {payload.audience}. "
        f"Sequence type: {payload.sequence_type}. "
        f"Strategy: {seq_descriptions.get(payload.sequence_type, seq_descriptions['welcome'])}\n"
        "Return JSON with key: emails (array of 3 objects: "
        "{email_number: int (1-3), subject_line: str (max 60 chars, compelling), "
        "preview_text: str (max 90 chars), "
        "body: str (200-300 words, with greeting and sign-off, use \\n for line breaks), "
        "cta_text: str (button text, max 25 chars), "
        "send_delay: str (e.g. 'Immediately', 'Day 2', 'Day 5')}). "
        "Return ONLY valid JSON, no markdown."
    )
    try:
        text = await llm_complete(f"email-{user['id']}", sys_msg, user_text)
        parsed = extract_json(text)
        if "emails" not in parsed:
            parsed = {"emails": [
                {"email_number": 1, "subject_line": f"Welcome to {payload.product}! 🎉",
                 "preview_text": "You made a great choice. Here's what's next...",
                 "body": f"Hi there!\n\nWelcome to {payload.product}. We're thrilled to have you.\n\nBest,\nThe Team",
                 "cta_text": "Get Started", "send_delay": "Immediately"},
                {"email_number": 2, "subject_line": "3 ways to get the most value",
                 "preview_text": "Quick tips to supercharge your experience",
                 "body": f"Hi again!\n\nHere are 3 tips to make the most of {payload.product}...\n\nCheers!",
                 "cta_text": "Explore Features", "send_delay": "Day 2"},
                {"email_number": 3, "subject_line": "You're missing out on this",
                 "preview_text": "See what others are achieving",
                 "body": f"Hey!\n\nOther users of {payload.product} are seeing amazing results...\n\nJoin them!",
                 "cta_text": "See Results", "send_delay": "Day 5"},
            ]}
    except Exception as e:
        logger.exception("email sequence gen failed")
        parsed = {"emails": [
            {"email_number": 1, "subject_line": f"Welcome to {payload.product}!",
             "preview_text": "You made a great choice.",
             "body": f"Welcome to {payload.product}. We're thrilled!",
             "cta_text": "Get Started", "send_delay": "Immediately"},
        ], "error": str(e)}
    await db.ai_jobs.insert_one({
        "id": gen_id(), "user_id": user["id"], "brand_id": payload.brand_id,
        "type": "email_sequence", "status": "completed", "progress": 100,
        "created_at": now_iso(), "input": payload.model_dump(), "result": parsed,
        "completed_at": now_iso(),
    })
    return parsed


@api_router.post("/ai/brand-voice")
async def gen_brand_voice(payload: BrandVoiceGenIn, user: dict = Depends(get_current_user)):
    """Generate a brand voice guide."""
    sys_msg = "You are a brand strategist specializing in verbal identity. Output JSON only."
    user_text = (
        f"Create a brand voice guide for: {payload.brand_name}. "
        f"Industry: {payload.industry}. "
        f"{'Core values: ' + ', '.join(payload.values) + '. ' if payload.values else ''}"
        f"{'Target audience: ' + payload.target_audience + '. ' if payload.target_audience else ''}\n"
        "Return JSON with keys: "
        "voice_personality (str, 2-3 sentence description of the brand's voice), "
        "tone_attributes (array of 4 objects: {attribute: str (one word), description: str (max 50 chars), intensity: int (1-10)}), "
        "do_phrases (array of 5 str, example phrases the brand SHOULD use), "
        "dont_phrases (array of 5 str, example phrases the brand should AVOID), "
        "sample_tagline (str, max 60 chars), "
        "sample_social_post (str, max 200 chars, example social media post in this voice), "
        "sample_email_opener (str, max 100 chars, example email greeting). "
        "Return ONLY valid JSON, no markdown."
    )
    try:
        text = await llm_complete(f"voice-{user['id']}", sys_msg, user_text)
        parsed = extract_json(text)
        if "voice_personality" not in parsed:
            parsed = {
                "voice_personality": f"{payload.brand_name} speaks with confidence, warmth, and clarity. We're the trusted friend who also happens to be an expert.",
                "tone_attributes": [
                    {"attribute": "Confident", "description": "Speak with authority, not arrogance", "intensity": 8},
                    {"attribute": "Warm", "description": "Approachable and human", "intensity": 7},
                    {"attribute": "Clear", "description": "Simple language, no jargon", "intensity": 9},
                    {"attribute": "Energetic", "description": "Optimistic and forward-looking", "intensity": 6},
                ],
                "do_phrases": ["Let's grow together", "Here's what works", "You deserve better", "Simple and powerful", "Built for you"],
                "dont_phrases": ["Buy now or miss out", "As per our policy", "Please be advised", "Synergize", "Circle back"],
                "sample_tagline": f"{payload.brand_name} — Growth, Simplified.",
                "sample_social_post": f"Big things are happening at {payload.brand_name}. We just made it 10x easier to reach your audience. 🚀",
                "sample_email_opener": f"Hey there! Great news from {payload.brand_name} —",
            }
    except Exception as e:
        logger.exception("brand voice gen failed")
        parsed = {
            "voice_personality": f"{payload.brand_name} communicates with clarity and confidence.",
            "tone_attributes": [{"attribute": "Professional", "description": "Clear and authoritative", "intensity": 7}],
            "do_phrases": ["Let's grow together"],
            "dont_phrases": ["Buy now or miss out"],
            "sample_tagline": f"{payload.brand_name} — Built for Growth.",
            "sample_social_post": f"Exciting updates from {payload.brand_name}!",
            "sample_email_opener": f"Hi! News from {payload.brand_name} —",
            "error": str(e)
        }
    await db.ai_jobs.insert_one({
        "id": gen_id(), "user_id": user["id"], "brand_id": payload.brand_id,
        "type": "brand_voice", "status": "completed", "progress": 100,
        "created_at": now_iso(), "input": payload.model_dump(), "result": parsed,
        "completed_at": now_iso(),
    })
    return parsed


@api_router.post("/ai/image-variations")
async def gen_image_variations(payload: ImageVariationsIn, user: dict = Depends(get_current_user)):
    """Generate multiple DALL-E images with different style modifiers."""
    openai_key = os.environ.get("OPENAI_API_KEY")
    if not openai_key:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY not configured")
    style_hint = CREATIVE_STYLE_PROMPTS.get(payload.style, CREATIVE_STYLE_PROMPTS["modern"])

    job_id = gen_id()
    await db.ai_jobs.insert_one({
        "id": job_id, "user_id": user["id"], "brand_id": payload.brand_id,
        "type": "image_variations", "status": "running", "progress": 10,
        "created_at": now_iso(), "input": payload.model_dump(), "result": None,
    })

    images = []
    headers = {
        "Authorization": f"Bearer {openai_key}",
        "Content-Type": "application/json"
    }
    
    # Generate 2 variations sequentially (DALL-E 3 only supports n=1)
    for i in range(2):
        variation_prompts = [
            f"A professional, high-quality ad creative, square 1:1, {style_hint}: {payload.prompt}",
            f"An alternative creative design, square 1:1, different composition, {style_hint}: {payload.prompt}",
        ]
        
        request_payload = {
            "model": "gpt-image-2",
            "prompt": variation_prompts[i],
            "size": "1024x1024",
            "n": 1
        }
        
        try:
            async with _httpx.AsyncClient(timeout=90.0) as cl:
                response = await cl.post("https://api.openai.com/v1/images/generations", headers=headers, json=request_payload)
                response.raise_for_status()
                data = response.json()
                b64_data = data["data"][0].get("b64_json", "")
                image_url = f"data:image/png;base64,{b64_data}" if b64_data else data["data"][0].get("url", "")
                images.append({"url": image_url, "style": payload.style, "variation": i + 1})
                await db.ai_jobs.update_one({"id": job_id}, {"$set": {"progress": 30 + (i + 1) * 35}})
        except Exception as e:
            logger.warning(f"image variation {i+1} failed: {e}")
            images.append({
                "url": f"https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=900&q=80",
                "style": payload.style, "variation": i + 1, "fallback": True
            })

    result = {"images": images, "style": payload.style}
    await db.ai_jobs.update_one({"id": job_id}, {
        "$set": {"status": "completed", "progress": 100, "result": result, "completed_at": now_iso()}
    })
    return {"job_id": job_id, **result}


@api_router.get("/ai/jobs")
async def list_ai_jobs(user: dict = Depends(get_current_user)):
    """Fetch recent AI generations for the user."""
    jobs = await db.ai_jobs.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return jobs


# =============== CAMPAIGNS ===============
@api_router.post("/campaigns")
async def create_campaign(payload: CampaignIn, user: dict = Depends(get_current_user)):
    cid = gen_id()
    brand = await db.brands.find_one({"user_id": user["id"]}, {"_id": 0})
    doc = {
        "id": cid, "user_id": user["id"], "brand_id": brand["id"] if brand else None,
        "name": payload.name, "objective": payload.objective,
        "daily_budget": payload.daily_budget, "target_cities": payload.target_cities,
        "creatives": payload.creatives, "status": "draft",
        "created_at": now_iso(),
    }
    await db.campaigns.insert_one(doc)
    doc.pop("_id", None)
    return {**doc}


@api_router.get("/campaigns")
async def list_campaigns(user: dict = Depends(get_current_user)):
    items = await db.campaigns.find({"user_id": user["id"]}, {"_id": 0}) \
        .sort("created_at", -1).to_list(200)
    # attach quick stats
    import hashlib
    for c in items:
        try:
            stat = await db.campaign_stats.find_one({"campaign_id": c["id"]}, {"_id": 0})
        except Exception:
            stat = None
        if not stat and c.get("status") in ("active", "completed"):
            seed_val = int(hashlib.md5(c["id"].encode()).hexdigest(), 16)
            random.seed(seed_val)
            stat = generate_seed_stats(c["id"], user["id"])
            random.seed()
        c["stats"] = stat or {}
    return items


@api_router.get("/campaigns/{cid}")
async def get_campaign(cid: str, user: dict = Depends(get_current_user)):
    c = await db.campaigns.find_one({"id": cid, "user_id": user["id"]}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Campaign not found")
    try:
        stat = await db.campaign_stats.find_one({"campaign_id": cid}, {"_id": 0})
    except Exception:
        stat = None
    if not stat and c.get("status") in ("active", "completed"):
        import hashlib
        seed_val = int(hashlib.md5(c["id"].encode()).hexdigest(), 16)
        random.seed(seed_val)
        stat = generate_seed_stats(c["id"], user["id"])
        random.seed()
    c["stats"] = stat or {}
    return c


META_GRAPH_BASE = "https://graph.facebook.com/v23.0"


async def meta_create_campaign(c: dict) -> dict:
    """Real Meta Marketing API call when token+ad_account configured; else return simulated id."""
    token = os.environ.get("META_ACCESS_TOKEN")
    ad_account = os.environ.get("META_AD_ACCOUNT_ID")
    if not token or not ad_account:
        return {"configured": False,
                "meta_campaign_id": f"meta_sim_{uuid.uuid4().hex[:12]}",
                "reason": "META_ACCESS_TOKEN/META_AD_ACCOUNT_ID not configured (simulated)"}
    obj_map = {"leads": "OUTCOME_LEADS", "sales": "OUTCOME_SALES", "awareness": "OUTCOME_AWARENESS"}
    body = {
        "name": c["name"],
        "objective": obj_map.get(c["objective"], "OUTCOME_LEADS"),
        "status": "PAUSED",
        "special_ad_categories": "[]",
        "access_token": token,
    }
    url = f"{META_GRAPH_BASE}/{ad_account}/campaigns"
    try:
        async with _httpx.AsyncClient(timeout=20.0) as cl:
            r = await cl.post(url, data=body)
        if r.status_code >= 400:
            return {"configured": False, "ok": False, "attempted": True, "error": r.text[:300],
                    "meta_campaign_id": f"meta_sim_{uuid.uuid4().hex[:12]}"}
        data = r.json()
        return {"configured": True, "ok": True,
                "meta_campaign_id": data.get("id", f"meta_{uuid.uuid4().hex[:12]}"),
                "raw": data}
    except Exception as e:
        return {"configured": False, "ok": False, "attempted": True, "error": str(e),
                "meta_campaign_id": f"meta_sim_{uuid.uuid4().hex[:12]}"}


async def meta_update_campaign_status(meta_id: str, status: str) -> dict:
    """ACTIVE / PAUSED."""
    token = os.environ.get("META_ACCESS_TOKEN")
    if not token or not meta_id or meta_id.startswith("meta_sim_"):
        return {"configured": bool(token), "simulated": True}
    url = f"{META_GRAPH_BASE}/{meta_id}"
    try:
        async with _httpx.AsyncClient(timeout=15.0) as cl:
            r = await cl.post(url, data={"status": status, "access_token": token})
        return {"configured": True, "ok": r.status_code < 400, "body": r.text[:200]}
    except Exception as e:
        return {"configured": True, "ok": False, "error": str(e)}


@api_router.post("/campaigns/{cid}/action")
async def campaign_action(cid: str, payload: CampaignActionIn,
                          user: dict = Depends(get_current_user)):
    c = await db.campaigns.find_one({"id": cid, "user_id": user["id"]})
    if not c:
        raise HTTPException(status_code=404, detail="Campaign not found")
    new_status = {"launch": "active", "pause": "paused", "resume": "active"}[payload.action]
    update = {"status": new_status}
    meta_info = None
    if payload.action == "launch" and not c.get("meta_campaign_id"):
        meta_info = await meta_create_campaign(c)
        update["meta_campaign_id"] = meta_info["meta_campaign_id"]
        if meta_info.get("ok"):
            await meta_update_campaign_status(meta_info["meta_campaign_id"], "ACTIVE")
        # always seed local analytics (stats/leads) so the UI is alive even with sandbox token
        stats = generate_seed_stats(cid, c["user_id"])
        try:
            await db.campaign_stats.update_one(
                {"campaign_id": cid}, {"$set": stats}, upsert=True)
        except Exception as e:
            logger.warning(f"Failed to seed campaign_stats: {e}")
        await seed_leads_for_campaign(c)
    elif payload.action in ("pause", "resume") and c.get("meta_campaign_id"):
        await meta_update_campaign_status(c["meta_campaign_id"],
                                          "ACTIVE" if payload.action == "resume" else "PAUSED")
    await db.campaigns.update_one({"id": cid}, {"$set": {"status": new_status}})
    if update.get("meta_campaign_id"):
        await db.campaigns.update_one({"id": cid}, {"$set": {"meta_campaign_id": update["meta_campaign_id"]}})
    return {"ok": True, "status": new_status, "meta": meta_info}


def generate_seed_stats(cid: str, uid: str) -> dict:
    impressions = random.randint(8000, 45000)
    reach = int(impressions * 0.7)
    clicks = int(impressions * random.uniform(0.012, 0.035))
    leads = int(clicks * random.uniform(0.05, 0.2))
    spend = round(random.uniform(800, 6000), 2)
    cities = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Ahmedabad"]
    return {
        "campaign_id": cid, "user_id": uid,
        "impressions": impressions, "reach": reach, "clicks": clicks, "leads": leads,
        "spend": spend,
        "ctr": round((clicks / impressions) * 100, 2) if impressions else 0,
        "cpc": round(spend / clicks, 2) if clicks else 0,
        "cpl": round(spend / leads, 2) if leads else 0,
        "roas": round(random.uniform(1.5, 4.5), 2),
        "city_breakdown": [
            {"city": c, "clicks": random.randint(50, 500), "leads": random.randint(2, 40)}
            for c in random.sample(cities, k=5)
        ],
        "creative_performance": [
            {"type": "image", "ctr": round(random.uniform(1.0, 3.5), 2),
             "leads": random.randint(5, 60)},
            {"type": "carousel", "ctr": round(random.uniform(1.5, 4.0), 2),
             "leads": random.randint(8, 80)},
            {"type": "video", "ctr": round(random.uniform(2.0, 4.5), 2),
             "leads": random.randint(10, 90)},
        ],
        "daily_trend": [
            {"date": (datetime.now(timezone.utc) - timedelta(days=i)).strftime("%Y-%m-%d"),
             "impressions": random.randint(500, 4000),
             "clicks": random.randint(15, 200),
             "leads": random.randint(1, 25),
             "spend": round(random.uniform(50, 400), 2)}
            for i in range(29, -1, -1)
        ],
        "updated_at": now_iso(),
    }


# =============== LEADS ===============
INDIAN_FIRST = ["Aarav", "Priya", "Rohan", "Sneha", "Vikram", "Ananya", "Karthik", "Meera",
                "Arjun", "Kavya", "Rahul", "Pooja", "Amit", "Divya", "Suresh", "Neha"]
INDIAN_LAST = ["Sharma", "Patel", "Gupta", "Reddy", "Singh", "Kumar", "Verma", "Iyer",
               "Mehta", "Nair", "Das", "Rao", "Joshi", "Banerjee"]
CITIES = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Ahmedabad",
          "Kolkata", "Jaipur", "Surat"]


async def seed_leads_for_campaign(c: dict):
    leads = []
    n = random.randint(8, 18)
    for _ in range(n):
        score = random.randint(20, 99)
        quality = "hot" if score >= 75 else ("warm" if score >= 45 else "cold")
        fname = random.choice(INDIAN_FIRST)
        lname = random.choice(INDIAN_LAST)
        reasons_map = {
            "hot": ["High intent keywords", "Past purchase signals", "Quick form completion"],
            "warm": ["Moderate engagement", "City matches target", "Budget aligned"],
            "cold": ["Generic info", "Low engagement", "Outside target age"],
        }
        leads.append({
            "id": gen_id(), "campaign_id": c["id"], "brand_id": c.get("brand_id"),
            "user_id": c["user_id"],
            "full_name": f"{fname} {lname}",
            "phone": f"+91 9{random.randint(100000000, 999999999)}",
            "email": f"{fname.lower()}.{lname.lower()}@example.com",
            "city": random.choice(CITIES),
            "score": score, "quality": quality,
            "score_reasons": reasons_map[quality],
            "status": "new", "source": "meta_ad",
            "whatsapp_sent": False, "is_duplicate": False,
            "created_at": (datetime.now(timezone.utc) - timedelta(
                minutes=random.randint(1, 4320))).isoformat(),
        })
    if leads:
        await db.leads.insert_many(leads)


@api_router.get("/leads")
async def list_leads(user: dict = Depends(get_current_user),
                     quality: Optional[str] = None,
                     status_f: Optional[str] = Query(None, alias="status"),
                     campaign_id: Optional[str] = None,
                     limit: int = 200):
    q = {"user_id": user["id"]}
    if quality:
        q["quality"] = quality
    if status_f:
        q["status"] = status_f
    if campaign_id:
        q["campaign_id"] = campaign_id
    items = await db.leads.find(q, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return items


@api_router.get("/leads/{lid}")
async def get_lead(lid: str, user: dict = Depends(get_current_user)):
    l = await db.leads.find_one({"id": lid, "user_id": user["id"]}, {"_id": 0})
    if not l:
        raise HTTPException(status_code=404, detail="Lead not found")
    return l


@api_router.patch("/leads/{lid}")
async def update_lead_status(lid: str, payload: LeadStatusIn,
                             user: dict = Depends(get_current_user)):
    res = await db.leads.update_one({"id": lid, "user_id": user["id"]},
                                    {"$set": {"status": payload.status}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Lead not found")
    return {"ok": True}


@api_router.get("/leads/export/csv")
async def export_leads(user: dict = Depends(get_current_user)):
    items = await db.leads.find({"user_id": user["id"]}, {"_id": 0}) \
        .sort("created_at", -1).to_list(2000)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Name", "Phone", "Email", "City", "Quality", "Score",
                     "Status", "Source", "Created"])
    for l in items:
        writer.writerow([l.get("full_name"), l.get("phone"), l.get("email"),
                         l.get("city"), l.get("quality"), l.get("score"),
                         l.get("status"), l.get("source"), l.get("created_at")])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]), media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=leads.csv"})


async def send_whatsapp_message(to_phone: str, lead_name: str, score: int, quality: str) -> dict:
    """Send WhatsApp template message via 360dialog Cloud API. Returns dict with ok+details."""
    api_key = os.environ.get("D360_API_KEY")
    phone_id = os.environ.get("D360_PHONE_ID")
    template = os.environ.get("D360_TEMPLATE_NAME", "new_lead_alert")
    if not api_key or not phone_id:
        return {"ok": False, "configured": False,
                "reason": "D360_API_KEY/D360_PHONE_ID not configured (running in simulation)"}
    url = f"https://waba-v2.360dialog.io/messages"
    headers = {"D360-API-KEY": api_key, "Content-Type": "application/json"}
    payload = {
        "messaging_product": "whatsapp",
        "to": to_phone.lstrip("+").replace(" ", ""),
        "type": "template",
        "template": {
            "name": template,
            "language": {"code": "en"},
            "components": [{
                "type": "body",
                "parameters": [
                    {"type": "text", "text": lead_name},
                    {"type": "text", "text": str(score)},
                    {"type": "text", "text": quality.upper()},
                ],
            }],
        },
    }
    try:
        async with _httpx.AsyncClient(timeout=15.0) as c:
            r = await c.post(url, json=payload, headers=headers)
        return {"ok": r.status_code < 400, "configured": True,
                "status": r.status_code, "body": r.text[:400]}
    except Exception as e:
        return {"ok": False, "configured": True, "error": str(e)}


@api_router.post("/leads/{lid}/whatsapp")
async def send_whatsapp(lid: str, user: dict = Depends(get_current_user)):
    """Send WhatsApp alert to lead-owner (the SMB user) via 360dialog when configured."""
    lead = await db.leads.find_one({"id": lid, "user_id": user["id"]}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    target_phone = user.get("phone") or lead.get("phone")
    if not target_phone:
        raise HTTPException(status_code=400, detail="No destination phone on file")
    result = await send_whatsapp_message(target_phone, lead["full_name"],
                                         lead.get("score", 0), lead.get("quality", "warm"))
    await db.leads.update_one({"id": lid}, {"$set": {
        "whatsapp_sent": bool(result.get("ok")),
        "whatsapp_meta": result,
        "whatsapp_attempted_at": now_iso(),
    }})
    logger.info(f"[WhatsApp] lead={lid} configured={result.get('configured')} ok={result.get('ok')}")
    return {"ok": result.get("ok", False), "configured": result.get("configured", False),
            "details": result}


# =============== ANALYTICS ===============
@api_router.get("/analytics/dashboard")
async def analytics_dashboard(user: dict = Depends(get_current_user),
                              period: str = "30d"):
    campaigns = await db.campaigns.find({"user_id": user["id"]}, {"_id": 0}).to_list(500)
    try:
        stats_docs = await db.campaign_stats.find({"user_id": user["id"]}, {"_id": 0}).to_list(500)
    except Exception as e:
        import logging
        logging.warning(f"Failed to fetch campaign_stats: {e}")
        stats_docs = []

    if not stats_docs and campaigns:
        import hashlib
        for c in campaigns:
            if c.get("status") in ("active", "completed"):
                seed_val = int(hashlib.md5(c["id"].encode()).hexdigest(), 16)
                random.seed(seed_val)
                stats_docs.append(generate_seed_stats(c["id"], user["id"]))
        random.seed()

    leads_count = await db.leads.count_documents({"user_id": user["id"]})
    total = {"impressions": 0, "clicks": 0, "leads": 0, "spend": 0.0,
             "reach": 0, "ctr": 0, "cpc": 0, "cpl": 0, "roas": 0}
    for s in stats_docs:
        total["impressions"] += s.get("impressions", 0)
        total["reach"] += s.get("reach", 0)
        total["clicks"] += s.get("clicks", 0)
        total["leads"] += s.get("leads", 0)
        total["spend"] += s.get("spend", 0)
    if total["impressions"]:
        total["ctr"] = round((total["clicks"] / total["impressions"]) * 100, 2)
    if total["clicks"]:
        total["cpc"] = round(total["spend"] / total["clicks"], 2)
    if total["leads"]:
        total["cpl"] = round(total["spend"] / total["leads"], 2)
    total["roas"] = round(random.uniform(1.8, 3.5), 2) if stats_docs else 0
    total["spend"] = round(total["spend"], 2)

    # Aggregate daily trend (limit by period)
    days = {"7d": 7, "30d": 30, "90d": 90}.get(period, 30)
    bucket = {}
    for s in stats_docs:
        for d in s.get("daily_trend", []):
            k = d["date"]
            if k not in bucket:
                bucket[k] = {"date": k, "impressions": 0, "clicks": 0,
                             "leads": 0, "spend": 0}
            bucket[k]["impressions"] += d["impressions"]
            bucket[k]["clicks"] += d["clicks"]
            bucket[k]["leads"] += d["leads"]
            bucket[k]["spend"] += d["spend"]
    trend = sorted(bucket.values(), key=lambda x: x["date"])[-days:]

    # city aggregate
    city_agg = {}
    for s in stats_docs:
        for c in s.get("city_breakdown", []):
            ck = c["city"]
            city_agg.setdefault(ck, {"city": ck, "clicks": 0, "leads": 0})
            city_agg[ck]["clicks"] += c["clicks"]
            city_agg[ck]["leads"] += c["leads"]
    cities = sorted(city_agg.values(), key=lambda x: x["leads"], reverse=True)[:8]

    return {
        "totals": total,
        "campaigns_count": len(campaigns),
        "active_campaigns": sum(1 for c in campaigns if c["status"] == "active"),
        "leads_count": leads_count,
        "daily_trend": trend,
        "city_breakdown": cities,
        "recommendations": [
            "Increase budget on Mumbai (best CPL)",
            "Pause low-CTR creatives below 1%",
            "Retarget lookalike audience from converted leads",
        ],
    }


# =============== AD RUNS (AI Studio Ad Manager) ===============
def generate_ad_run_metrics(status: str) -> dict:
    """Generate simulated performance metrics for an ad run."""
    if status in ("paused", "stopped", "draft"):
        return {"impressions": 0, "clicks": 0, "leads": 0, "spend": 0.0, "ctr": 0, "cpl": 0, "roas": 0}
    impressions = random.randint(3000, 25000)
    clicks = int(impressions * random.uniform(0.012, 0.038))
    leads = int(clicks * random.uniform(0.05, 0.22))
    spend = round(random.uniform(300, 4000), 2)
    return {
        "impressions": impressions,
        "clicks": clicks,
        "leads": leads,
        "spend": spend,
        "ctr": round((clicks / impressions) * 100, 2) if impressions else 0,
        "cpl": round(spend / leads, 2) if leads else 0,
        "roas": round(random.uniform(1.4, 4.8), 2),
    }


@api_router.post("/ad-runs")
async def create_ad_run(payload: AdRunIn, user: dict = Depends(get_current_user)):
    """Create a new ad run from AI Studio."""
    run_id = gen_id()
    end_date = (datetime.now(timezone.utc) + timedelta(days=payload.duration_days)).isoformat()
    doc = {
        "id": run_id,
        "user_id": user["id"],
        "campaign_id": payload.campaign_id,
        "name": payload.name,
        "objective": payload.objective,
        "daily_budget": payload.daily_budget,
        "total_budget": round(payload.daily_budget * payload.duration_days, 2),
        "target_cities": payload.target_cities,
        "creative_headline": payload.creative_headline,
        "creative_body": payload.creative_body,
        "creative_image_url": payload.creative_image_url,
        "duration_days": payload.duration_days,
        "platform": payload.platform,
        "status": "draft",
        "metrics": generate_ad_run_metrics("draft"),
        "created_at": now_iso(),
        "updated_at": now_iso(),
        "scheduled_end": end_date,
    }
    await db.ad_runs.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/ad-runs")
async def list_ad_runs(user: dict = Depends(get_current_user)):
    """List all ad runs for the current user."""
    items = await db.ad_runs.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return items


@api_router.get("/ad-runs/{run_id}")
async def get_ad_run(run_id: str, user: dict = Depends(get_current_user)):
    run = await db.ad_runs.find_one({"id": run_id, "user_id": user["id"]}, {"_id": 0})
    if not run:
        raise HTTPException(status_code=404, detail="Ad run not found")
    return run


@api_router.patch("/ad-runs/{run_id}/action")
async def ad_run_action(run_id: str, payload: AdRunActionIn, user: dict = Depends(get_current_user)):
    """Start, pause, resume, or stop an ad run."""
    run = await db.ad_runs.find_one({"id": run_id, "user_id": user["id"]})
    if not run:
        raise HTTPException(status_code=404, detail="Ad run not found")
    status_map = {"start": "active", "pause": "paused", "resume": "active", "stop": "stopped"}
    new_status = status_map[payload.action]
    metrics = generate_ad_run_metrics(new_status)
    if new_status == "active":
        # Accumulate metrics on resume/start
        existing = run.get("metrics", {})
        metrics = {k: (existing.get(k, 0) + v if isinstance(v, (int, float)) else v)
                   for k, v in metrics.items()}
    await db.ad_runs.update_one({"id": run_id}, {"$set": {
        "status": new_status, "metrics": metrics, "updated_at": now_iso()
    }})
    return {"ok": True, "status": new_status, "metrics": metrics}


@api_router.get("/ad-manager/summary")
async def ad_manager_summary(user: dict = Depends(get_current_user)):
    """Aggregated Ad Manager dashboard stats across all ad runs."""
    runs = await db.ad_runs.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    total = {"impressions": 0, "clicks": 0, "leads": 0, "spend": 0.0}
    active_count = sum(1 for r in runs if r.get("status") == "active")
    for r in runs:
        m = r.get("metrics", {})
        total["impressions"] += m.get("impressions", 0)
        total["clicks"] += m.get("clicks", 0)
        total["leads"] += m.get("leads", 0)
        total["spend"] += m.get("spend", 0)
    total["spend"] = round(total["spend"], 2)
    total["ctr"] = round((total["clicks"] / total["impressions"]) * 100, 2) if total["impressions"] else 0
    total["cpl"] = round(total["spend"] / total["leads"], 2) if total["leads"] else 0
    platform_breakdown = {}
    for r in runs:
        p = r.get("platform", "meta")
        m = r.get("metrics", {})
        platform_breakdown.setdefault(p, {"platform": p, "runs": 0, "spend": 0, "leads": 0})
        platform_breakdown[p]["runs"] += 1
        platform_breakdown[p]["spend"] += m.get("spend", 0)
        platform_breakdown[p]["leads"] += m.get("leads", 0)
    return {
        "total_runs": len(runs),
        "active_runs": active_count,
        "totals": total,
        "platform_breakdown": list(platform_breakdown.values()),
        "recent_runs": runs[:5],
    }


# =============== ADMIN ===============
@api_router.get("/admin/users")
async def admin_users(user: dict = Depends(require_admin)):
    items = await db.users.find({}, {"_id": 0, "password_hash": 0, "otp": 0}) \
        .sort("created_at", -1).to_list(500)
    return items


@api_router.get("/admin/campaigns")
async def admin_campaigns(user: dict = Depends(require_admin)):
    items = await db.campaigns.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return items


@api_router.post("/admin/campaigns/{cid}/approve")
async def admin_approve(cid: str, user: dict = Depends(require_admin)):
    await db.campaigns.update_one({"id": cid}, {"$set": {"approved": True}})
    return {"ok": True}


# =============== UPLOADS (Disk-backed; S3/Cloudinary-ready) ===============
UPLOAD_DIR = Path(os.environ.get("UPLOAD_DIR", str(ROOT_DIR / "uploads")))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@api_router.post("/uploads")
async def upload_file(request: Request, file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    """Save an uploaded file to disk + return a public URL.
    Replaces base64 storage. Easy to swap for Cloudinary/S3 later by changing this function only."""
    ext = (file.filename or "file").split(".")[-1].lower()
    if ext not in {"png", "jpg", "jpeg", "webp", "svg", "gif"}:
        raise HTTPException(status_code=400, detail="Unsupported file type")
    name = f"{uuid.uuid4().hex}.{ext}"
    user_dir = UPLOAD_DIR / user["id"]
    user_dir.mkdir(exist_ok=True)
    target = user_dir / name
    MAX_BYTES = 5 * 1024 * 1024
    total = 0
    with open(target, "wb") as f:
        while True:
            chunk = await file.read(1024 * 64)
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_BYTES:
                f.close()
                try:
                    target.unlink(missing_ok=True)
                except Exception:
                    pass
                raise HTTPException(status_code=400, detail="File too large (5MB max)")
            f.write(chunk)
    public_base = os.environ.get("PUBLIC_BASE_URL") or str(request.base_url).rstrip("/")
    public_url = f"{public_base.rstrip('/')}/api/uploads/{user['id']}/{name}"
    return {"url": public_url, "filename": name, "size": total}


# =============== Meta Lead Webhook ===============
@api_router.get("/webhook/meta")
async def meta_webhook_verify(request: Request):
    """GET verification handshake required by Meta when subscribing webhooks."""
    mode = request.query_params.get("hub.mode")
    token = request.query_params.get("hub.verify_token")
    challenge = request.query_params.get("hub.challenge")
    verify_token = os.environ.get("META_WEBHOOK_VERIFY_TOKEN", "bizleap_meta_verify_2026")
    if mode == "subscribe" and token == verify_token:
        return Response(content=challenge or "", media_type="text/plain")
    raise HTTPException(status_code=403, detail="Verification failed")


@api_router.post("/webhook/meta")
async def meta_webhook_receive(request: Request):
    """Real Meta lead webhook receiver with HMAC-SHA256 signature validation."""
    body = await request.body()
    secret = os.environ.get("META_APP_SECRET")
    if secret:
        sig = request.headers.get("x-hub-signature-256", "").replace("sha256=", "")
        expected = _hmac.new(secret.encode(), body, _hashlib.sha256).hexdigest()
        if not _hmac.compare_digest(sig, expected):
            raise HTTPException(status_code=403, detail="Invalid signature")
    else:
        logger.warning("META_APP_SECRET not set — webhook accepting unverified payloads (DEV ONLY)")
    try:
        payload = json.loads(body)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON")
    leads_saved = 0
    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {}) or {}
            # Each lead has a leadgen_id we'd normally fetch from Meta; in webhook test mode
            # the field_data may also be embedded.
            field_data = value.get("field_data") or []
            fields = {f.get("name"): f.get("values", [None])[0] for f in field_data}
            campaign_meta_id = value.get("campaign_id") or value.get("ad_id")
            owner = None
            if campaign_meta_id:
                c = await db.campaigns.find_one({"meta_campaign_id": campaign_meta_id})
                if c:
                    owner = c
            if not owner:
                continue
            score = random.randint(50, 95)
            quality = "hot" if score >= 75 else "warm"
            lead_doc = {
                "id": gen_id(),
                "campaign_id": owner["id"],
                "brand_id": owner.get("brand_id"),
                "user_id": owner["user_id"],
                "full_name": fields.get("full_name") or fields.get("name") or "Meta Lead",
                "phone": fields.get("phone_number") or fields.get("phone") or "",
                "email": fields.get("email") or "",
                "city": fields.get("city") or "",
                "score": score, "quality": quality,
                "score_reasons": ["Real Meta lead webhook"],
                "status": "new", "source": "meta_ad",
                "whatsapp_sent": False, "is_duplicate": False,
                "meta_leadgen_id": value.get("leadgen_id"),
                "created_at": now_iso(),
            }
            await db.leads.insert_one(lead_doc)
            leads_saved += 1
    return {"received": True, "leads_saved": leads_saved}


# =============== Misc ===============
@api_router.get("/")
async def root():
    return {"message": "Bizleap API", "version": "1.0.0"}


@app.get("/")
async def main_root():
    return {"message": "Welcome to Bizleap! Visit /docs for the interactive API documentation."}


# Include router
app.include_router(api_router)

# Mount uploads as static (under /api/uploads to match ingress routing)
app.mount("/api/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
