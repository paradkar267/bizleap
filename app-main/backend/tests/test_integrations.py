"""Bizleap integration tests - Iteration 3.
Tests new real integrations: Stripe Checkout, file uploads, WhatsApp 360dialog,
Meta Marketing API + lead webhook.
"""
import io
import json
import os
import uuid
import time
import requests
import pytest

BACKEND_URL = os.environ.get("BIZLEAP_TEST_URL", "https://pre-launch-check-8.preview.emergentagent.com")
BASE = BACKEND_URL.rstrip("/") + "/api"
PUBLIC_BASE_URL = BACKEND_URL

ADMIN_EMAIL = os.environ.get("BIZLEAP_ADMIN_EMAIL", "admin@bizleap.in")
ADMIN_PASSWORD = os.environ.get("BIZLEAP_ADMIN_PASSWORD", "Admin@123")

state = {}


# ---- fixtures ----
@pytest.fixture(scope="module")
def user_session():
    s = requests.Session()
    email = f"test_int_{uuid.uuid4().hex[:8]}@example.com"
    password = os.environ.get("BIZLEAP_TEST_USER_PASSWORD", "Test@1234")
    r = s.post(f"{BASE}/auth/register",
               json={"name": "Integration Tester", "email": email,
                     "phone": "+919999100100", "password": password})
    assert r.status_code == 200, r.text
    state["user_email"] = email
    state["user_id"] = r.json()["user"]["id"]
    return s


@pytest.fixture(scope="module")
def admin_session():
    s = requests.Session()
    r = s.post(f"{BASE}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return s


# =============== STRIPE CHECKOUT (real test mode) ===============
class TestStripeCheckout:
    def test_create_checkout_session(self, user_session):
        r = user_session.post(f"{BASE}/checkout/session",
                              json={"plan": "standard",
                                    "origin_url": "https://pre-launch-check-8.preview.emergentagent.com"})
        assert r.status_code == 200, r.text
        data = r.json()
        assert "url" in data and "session_id" in data
        assert data["url"].startswith("https://checkout.stripe.com"), f"URL: {data['url']}"
        assert data["session_id"].startswith("cs_test_"), f"session_id: {data['session_id']}"
        state["stripe_session_id"] = data["session_id"]

    def test_payment_transaction_initiated(self, user_session):
        # status endpoint will fetch tx doc; verify it does NOT activate sub yet
        sid = state["stripe_session_id"]
        r = user_session.get(f"{BASE}/checkout/status/{sid}")
        assert r.status_code == 200, r.text
        data = r.json()
        assert "status" in data and "payment_status" in data
        assert data["payment_status"] != "paid", f"Should not be paid (no card used): {data}"
        # /me subscription must still be null
        me = user_session.get(f"{BASE}/auth/me").json()
        assert me.get("subscription") in (None, {}, {"plan": None}), \
            f"Subscription should not be activated yet: {me.get('subscription')}"

    def test_webhook_stripe_malformed_body(self):
        # without signature, malformed body should be handled gracefully (400, not 500)
        r = requests.post(f"{BASE}/webhook/stripe",
                          data=b"not-a-valid-stripe-event",
                          headers={"Content-Type": "application/json"})
        assert r.status_code in (200, 400, 401, 403), f"Unexpected status: {r.status_code} body={r.text}"
        assert r.status_code != 500, f"Webhook 500-ed on malformed body: {r.text}"


# =============== UPLOADS ===============
def _make_png_bytes(size_bytes: int = 200) -> bytes:
    # Minimal valid PNG header + padding to reach size_bytes
    png_header = (b"\x89PNG\r\n\x1a\n"
                  b"\x00\x00\x00\rIHDR"
                  b"\x00\x00\x00\x01\x00\x00\x00\x01"
                  b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89")
    pad = max(0, size_bytes - len(png_header))
    return png_header + (b"\x00" * pad)


class TestUploads:
    def test_upload_png_returns_public_url(self, user_session):
        png = _make_png_bytes(500)
        files = {"file": ("test.png", png, "image/png")}
        r = user_session.post(f"{BASE}/uploads", files=files)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "url" in data and "filename" in data and "size" in data
        assert data["url"].startswith(PUBLIC_BASE_URL), f"URL: {data['url']}"
        assert "/api/uploads/" in data["url"]
        assert data["size"] == len(png)
        state["upload_url"] = data["url"]

    def test_uploaded_file_publicly_accessible(self):
        url = state.get("upload_url")
        assert url, "previous upload test must have set the url"
        r = requests.get(url)
        assert r.status_code == 200, f"GET upload failed: {r.status_code} {r.text[:200]}"
        # content-type may be image/png OR application/octet-stream depending on starlette static
        ct = r.headers.get("Content-Type", "")
        assert "image" in ct or "octet-stream" in ct, f"unexpected content-type: {ct}"
        assert r.content.startswith(b"\x89PNG"), "Returned bytes are not a PNG"

    def test_upload_rejects_non_image(self, user_session):
        files = {"file": ("test.txt", b"hello world", "text/plain")}
        r = user_session.post(f"{BASE}/uploads", files=files)
        assert r.status_code == 400, f"Expected 400 for .txt, got {r.status_code}: {r.text}"

    def test_upload_rejects_oversized(self, user_session):
        big = _make_png_bytes(5 * 1024 * 1024 + 1024)  # >5MB
        files = {"file": ("big.png", big, "image/png")}
        r = user_session.post(f"{BASE}/uploads", files=files)
        assert r.status_code == 400, f"Expected 400 for >5MB, got {r.status_code}: {r.text[:200]}"


# =============== WHATSAPP 360dialog (graceful fallback) ===============
class TestWhatsAppFallback:
    def _ensure_lead(self, user_session):
        """Onboard + create + launch campaign so that we have at least one lead."""
        if state.get("lead_id"):
            return
        # Onboarding (steps 1-4) - minimal
        user_session.post(f"{BASE}/brand/step1", json={
            "name": "IntBrand", "industry": "Fashion",
            "description": "test", "website": "https://t.example.in"})
        user_session.post(f"{BASE}/brand/step2", json={
            "target_cities": ["Mumbai"], "age_range": "25-44",
            "gender": "all", "interests": ["fashion"],
            "primary_goal": "leads", "monthly_budget": 50000})
        r3 = user_session.post(f"{BASE}/brand/step3", json={
            "reference_companies": ["Myntra"], "ad_style_preference": "bold"})
        # don't wait for AI job - just step4
        user_session.post(f"{BASE}/brand/step4", json={
            "logo_url": "https://example.com/logo.png",
            "product_images": ["https://example.com/p1.png"]})
        # create + launch campaign
        rc = user_session.post(f"{BASE}/campaigns", json={
            "name": "TEST_INT_Campaign",
            "objective": "leads", "daily_budget": 1500,
            "target_cities": ["Mumbai"],
            "creatives": [{"image": "https://example.com/a.png",
                           "headline": "test", "body": "test"}]})
        assert rc.status_code == 200, rc.text
        cid = rc.json()["id"]
        state["campaign_id"] = cid
        ra = user_session.post(f"{BASE}/campaigns/{cid}/action", json={"action": "launch"})
        assert ra.status_code == 200, ra.text
        state["launch_response"] = ra.json()
        leads = user_session.get(f"{BASE}/leads").json()
        assert len(leads) > 0, "no leads seeded after launch"
        state["lead_id"] = leads[0]["id"]

    def test_whatsapp_graceful_fallback(self, user_session):
        self._ensure_lead(user_session)
        lid = state["lead_id"]
        r = user_session.post(f"{BASE}/leads/{lid}/whatsapp")
        assert r.status_code == 200, r.text
        data = r.json()
        assert "ok" in data and "configured" in data and "details" in data
        assert not data["configured"], f"Expected configured=False (no D360 key): {data}"
        reason = (data["details"].get("reason") or "").lower()
        assert "not configured" in reason, f"reason should mention 'not configured': {data['details']}"
        # verify lead.whatsapp_meta persisted
        g = user_session.get(f"{BASE}/leads/{lid}").json()
        assert "whatsapp_meta" in g
        assert not g["whatsapp_meta"].get("configured")


# =============== META CAMPAIGN LAUNCH (graceful fallback) ===============
class TestMetaCampaignLaunch:
    def test_launch_returns_meta_sim_id(self, user_session):
        # piggy-back on the launch from TestWhatsAppFallback
        assert state.get("launch_response"), "launch must have happened earlier"
        resp = state["launch_response"]
        assert resp.get("ok")
        assert resp.get("status") == "active"
        meta = resp.get("meta") or {}
        assert not meta.get("configured"), f"expected configured=False: {meta}"
        mcid = meta.get("meta_campaign_id", "")
        assert mcid.startswith("meta_sim_"), f"meta_campaign_id should start with meta_sim_: {mcid}"
        state["meta_campaign_id"] = mcid

    def test_campaign_doc_has_meta_id(self, user_session):
        cid = state["campaign_id"]
        g = user_session.get(f"{BASE}/campaigns/{cid}").json()
        assert g.get("meta_campaign_id", "").startswith("meta_sim_")


# =============== META WEBHOOK ===============
class TestMetaWebhook:
    def test_verify_handshake_ok(self):
        r = requests.get(f"{BASE}/webhook/meta", params={
            "hub.mode": "subscribe",
            "hub.verify_token": "bizleap_meta_verify_2026",
            "hub.challenge": "hello",
        })
        assert r.status_code == 200, r.text
        assert r.text == "hello", f"unexpected body: {r.text!r}"

    def test_verify_handshake_wrong_token(self):
        r = requests.get(f"{BASE}/webhook/meta", params={
            "hub.mode": "subscribe",
            "hub.verify_token": "WRONG",
            "hub.challenge": "hello",
        })
        assert r.status_code == 403, r.text

    def test_meta_lead_webhook_saves_lead(self, user_session):
        mcid = state.get("meta_campaign_id")
        assert mcid, "meta_campaign_id must exist from earlier test"
        payload = {
            "entry": [{
                "changes": [{
                    "value": {
                        "campaign_id": mcid,
                        "leadgen_id": f"lg_test_{uuid.uuid4().hex[:8]}",
                        "field_data": [
                            {"name": "full_name", "values": ["Test Lead From Webhook"]},
                            {"name": "phone_number", "values": ["+919999911111"]},
                            {"name": "email", "values": ["t@e.com"]},
                            {"name": "city", "values": ["Pune"]},
                        ],
                    }
                }]
            }]
        }
        # no signature header; META_APP_SECRET is empty so should be accepted
        r = requests.post(f"{BASE}/webhook/meta",
                          data=json.dumps(payload),
                          headers={"Content-Type": "application/json"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("received")
        assert body.get("leads_saved", 0) >= 1, f"expected leads_saved>=1: {body}"

        # verify lead present in /api/leads for the user
        leads = user_session.get(f"{BASE}/leads").json()
        meta_leads = [l for l in leads if l.get("source") == "meta_ad"
                      and l.get("full_name") == "Test Lead From Webhook"]
        assert len(meta_leads) >= 1, "Meta-ad lead not found via /api/leads"


# =============== REGRESSION: previous endpoints still work ===============
class TestRegression:
    def test_plans(self):
        r = requests.get(f"{BASE}/plans")
        assert r.status_code == 200
        ids = {p["id"] for p in r.json()}
        assert {"starter", "standard", "growth"}.issubset(ids)

    def test_admin_users(self, admin_session):
        r = admin_session.get(f"{BASE}/admin/users")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_campaigns(self, admin_session):
        r = admin_session.get(f"{BASE}/admin/campaigns")
        assert r.status_code == 200

    def test_analytics_dashboard(self, user_session):
        r = user_session.get(f"{BASE}/analytics/dashboard")
        assert r.status_code == 200
        d = r.json()
        assert "totals" in d and "daily_trend" in d

    def test_leads_csv_export(self, user_session):
        r = user_session.get(f"{BASE}/leads/export/csv")
        assert r.status_code == 200
        assert "text/csv" in r.headers.get("Content-Type", "")

    def test_ai_ad_copy(self, user_session):
        r = user_session.post(f"{BASE}/ai/ad-copy", json={
            "product": "Kurtas", "audience": "Women 25-40", "tone": "energetic"})
        assert r.status_code == 200
        assert "variants" in r.json()

    def test_ai_creative(self, user_session):
        r = user_session.post(f"{BASE}/ai/creative", json={
            "prompt": "Festive banner"})
        assert r.status_code == 200
        assert "image_url" in r.json()

    def test_me_endpoint(self, user_session):
        r = user_session.get(f"{BASE}/auth/me")
        assert r.status_code == 200
        assert r.json()["email"] == state["user_email"]
