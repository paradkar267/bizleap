"""Bizleap backend e2e tests (pytest). Hits public REACT_APP_BACKEND_URL."""
import os
import time
import uuid
import requests
import pytest

# Test backend URL & admin credentials come from env (do not commit secrets)
BACKEND_URL = os.environ.get("BIZLEAP_TEST_URL", "https://pre-launch-check-8.preview.emergentagent.com")
BASE = BACKEND_URL.rstrip("/") + "/api"

ADMIN_EMAIL = os.environ.get("BIZLEAP_ADMIN_EMAIL", "admin@bizleap.in")
ADMIN_PASSWORD = os.environ.get("BIZLEAP_ADMIN_PASSWORD", "Admin@123")

# ---- shared state ----
state = {}


@pytest.fixture(scope="module")
def admin_session():
    s = requests.Session()
    r = s.post(f"{BASE}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return s


@pytest.fixture(scope="module")
def user_session():
    s = requests.Session()
    email = f"test_user_{uuid.uuid4().hex[:8]}@example.com"
    password = os.environ.get("BIZLEAP_TEST_USER_PASSWORD", "Test@1234")
    r = s.post(f"{BASE}/auth/register",
               json={"name": "Test User", "email": email, "phone": "+919999000111", "password": password})
    assert r.status_code == 200, r.text
    state["user_email"] = email
    state["user_password"] = password
    state["user_id"] = r.json()["user"]["id"]
    return s


# =============== AUTH ===============
class TestAuth:
    def test_register_and_login(self):
        s = requests.Session()
        email = f"test_reg_{uuid.uuid4().hex[:6]}@example.com"
        r = s.post(f"{BASE}/auth/register",
                   json={"name": "Reg User", "email": email, "phone": "+919876543210", "password": "Pass@1234"})
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["user"]["email"] == email
        assert "otp_dev" in data
        # cookie set
        assert "access_token" in s.cookies.get_dict()
        # login
        s2 = requests.Session()
        r2 = s2.post(f"{BASE}/auth/login", json={"email": email, "password": "Pass@1234"})
        assert r2.status_code == 200
        assert "access_token" in s2.cookies.get_dict()

    def test_admin_login(self, admin_session):
        r = admin_session.get(f"{BASE}/auth/me")
        assert r.status_code == 200
        u = r.json()
        assert u["email"] == ADMIN_EMAIL
        assert u["role"] == "admin"

    def test_login_invalid(self):
        r = requests.post(f"{BASE}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me_requires_auth(self):
        r = requests.get(f"{BASE}/auth/me")
        assert r.status_code == 401

    def test_logout_clears_cookies(self):
        s = requests.Session()
        s.post(f"{BASE}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        r = s.post(f"{BASE}/auth/logout")
        assert r.status_code == 200
        # After logout, /me should fail without cookies
        s2 = requests.Session()
        r2 = s2.get(f"{BASE}/auth/me")
        assert r2.status_code == 401

    def test_forgot_and_reset_password(self, user_session):
        email = state["user_email"]
        r = requests.post(f"{BASE}/auth/forgot-password", json={"email": email})
        assert r.status_code == 200
        token = r.json().get("token_dev")
        assert token, r.text
        new_pw = "NewPass@123"
        r2 = requests.post(f"{BASE}/auth/reset-password", json={"token": token, "password": new_pw})
        assert r2.status_code == 200
        # login with new password
        r3 = requests.post(f"{BASE}/auth/login", json={"email": email, "password": new_pw})
        assert r3.status_code == 200
        state["user_password"] = new_pw


# =============== PLANS / CHECKOUT ===============
class TestPlans:
    def test_get_plans(self):
        r = requests.get(f"{BASE}/plans")
        assert r.status_code == 200
        plans = r.json()
        ids = {p["id"] for p in plans}
        assert {"starter", "standard", "growth"}.issubset(ids)

    def test_checkout_activates(self, user_session):
        r = user_session.post(f"{BASE}/checkout", json={"plan": "standard"})
        assert r.status_code == 200, r.text
        sub = r.json()["subscription"]
        assert sub["active"]
        assert sub["plan"] == "standard"
        # verify via /me
        me = user_session.get(f"{BASE}/auth/me").json()
        assert me["subscription"]["plan"] == "standard"


# =============== BRAND ONBOARDING ===============
class TestBrandOnboarding:
    def test_step1(self, user_session):
        r = user_session.post(f"{BASE}/brand/step1", json={
            "name": "TestBrand", "industry": "Fashion",
            "description": "Indian fashion D2C", "website": "https://test.example.in"
        })
        assert r.status_code == 200
        state["brand_id"] = r.json()["brand_id"]

    def test_step2(self, user_session):
        r = user_session.post(f"{BASE}/brand/step2", json={
            "target_cities": ["Mumbai", "Delhi"], "age_range": "25-44",
            "gender": "all", "interests": ["fashion", "shopping"],
            "primary_goal": "leads", "monthly_budget": 50000
        })
        assert r.status_code == 200

    def test_step3_queues_ai_job(self, user_session):
        r = user_session.post(f"{BASE}/brand/step3", json={
            "reference_companies": ["Myntra", "Ajio"],
            "ad_style_preference": "bold"
        })
        assert r.status_code == 200
        job_id = r.json().get("job_id")
        assert job_id
        state["ai_job_id"] = job_id

    def test_ai_job_completes(self, user_session):
        job_id = state["ai_job_id"]
        deadline = time.time() + 30
        last = None
        while time.time() < deadline:
            r = user_session.get(f"{BASE}/ai/job/{job_id}")
            assert r.status_code == 200
            last = r.json()
            if last["status"] in ("completed", "failed"):
                break
            time.sleep(2)
        assert last is not None
        # Accept completed; failed acceptable but flag
        assert last["status"] == "completed", f"AI job did not complete: {last}"
        assert last.get("result"), "Empty result on completed job"

    def test_step4_sets_onboarding_complete(self, user_session):
        r = user_session.post(f"{BASE}/brand/step4", json={
            "logo_url": "https://example.com/logo.png",
            "product_images": ["https://example.com/p1.png"]
        })
        assert r.status_code == 200
        assert r.json()["onboarding_completed"]
        me = user_session.get(f"{BASE}/auth/me").json()
        assert me["onboarding_completed"]


# =============== AI ===============
class TestAI:
    def test_ad_copy(self, user_session):
        r = user_session.post(f"{BASE}/ai/ad-copy", json={
            "product": "Handmade Kurtas",
            "audience": "Women 25-40 in Mumbai",
            "tone": "energetic"
        })
        assert r.status_code == 200, r.text
        data = r.json()
        assert "variants" in data and len(data["variants"]) > 0

    def test_creative_generation(self, user_session):
        r = user_session.post(f"{BASE}/ai/creative", json={
            "prompt": "Festive sale banner for women kurta brand, bright colors"
        })
        assert r.status_code == 200, r.text
        data = r.json()
        assert "image_url" in data
        # accept fallback


# =============== CAMPAIGNS ===============
class TestCampaigns:
    def test_create_campaign(self, user_session):
        r = user_session.post(f"{BASE}/campaigns", json={
            "name": "TEST_Diwali_Sale",
            "objective": "leads",
            "daily_budget": 1500,
            "target_cities": ["Mumbai", "Delhi"],
            "creatives": [{"image": "https://example.com/a.png", "headline": "Diwali Sale",
                           "body": "50% off"}]
        })
        assert r.status_code == 200, r.text
        c = r.json()
        state["campaign_id"] = c["id"]
        assert c["status"] == "draft"

    def test_list_campaigns(self, user_session):
        r = user_session.get(f"{BASE}/campaigns")
        assert r.status_code == 200
        items = r.json()
        assert any(c["id"] == state["campaign_id"] for c in items)

    def test_launch_campaign_seeds_data(self, user_session):
        cid = state["campaign_id"]
        r = user_session.post(f"{BASE}/campaigns/{cid}/action", json={"action": "launch"})
        assert r.status_code == 200
        assert r.json()["status"] == "active"
        # verify status persisted with stats
        g = user_session.get(f"{BASE}/campaigns/{cid}").json()
        assert g["status"] == "active"
        assert g["stats"], "campaign stats not seeded"
        assert g["stats"].get("impressions", 0) > 0


# =============== LEADS ===============
class TestLeads:
    def test_list_leads_after_launch(self, user_session):
        r = user_session.get(f"{BASE}/leads")
        assert r.status_code == 200
        items = r.json()
        assert len(items) > 0, "No leads seeded after campaign launch"
        state["lead_id"] = items[0]["id"]

    def test_status_filter(self, user_session):
        r = user_session.get(f"{BASE}/leads", params={"status": "new"})
        assert r.status_code == 200
        items = r.json()
        assert all(l["status"] == "new" for l in items)

    def test_update_lead_status(self, user_session):
        lid = state["lead_id"]
        r = user_session.patch(f"{BASE}/leads/{lid}", json={"status": "contacted"})
        assert r.status_code == 200
        # verify persisted
        g = user_session.get(f"{BASE}/leads/{lid}").json()
        assert g["status"] == "contacted"

    def test_export_csv(self, user_session):
        r = user_session.get(f"{BASE}/leads/export/csv")
        assert r.status_code == 200
        assert "text/csv" in r.headers.get("Content-Type", "")
        assert "Name,Phone,Email" in r.text

    def test_whatsapp_graceful_fallback(self, user_session):
        # Endpoint contract changed: now returns {ok, configured, details}.
        # D360_API_KEY is intentionally empty -> configured=False, ok=False.
        lid = state["lead_id"]
        r = user_session.post(f"{BASE}/leads/{lid}/whatsapp")
        assert r.status_code == 200
        body = r.json()
        assert "ok" in body and "configured" in body and "details" in body
        assert not body["configured"]
        g = user_session.get(f"{BASE}/leads/{lid}").json()
        # whatsapp_meta persisted on the lead
        assert not g.get("whatsapp_meta", {}).get("configured")


# =============== ANALYTICS ===============
class TestAnalytics:
    def test_dashboard(self, user_session):
        r = user_session.get(f"{BASE}/analytics/dashboard")
        assert r.status_code == 200
        d = r.json()
        assert "totals" in d
        assert "daily_trend" in d
        assert "city_breakdown" in d
        assert "recommendations" in d
        assert d["totals"]["impressions"] > 0


# =============== ADMIN ===============
class TestAdmin:
    def test_admin_users(self, admin_session):
        r = admin_session.get(f"{BASE}/admin/users")
        assert r.status_code == 200
        users = r.json()
        assert isinstance(users, list) and len(users) >= 1

    def test_admin_campaigns(self, admin_session):
        r = admin_session.get(f"{BASE}/admin/campaigns")
        assert r.status_code == 200

    def test_admin_forbidden_for_user(self, user_session):
        r = user_session.get(f"{BASE}/admin/users")
        assert r.status_code == 403
