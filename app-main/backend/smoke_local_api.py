"""Local API smoke check.

Run manually with:
    python smoke_local_api.py
"""
import os

import requests


BASE_URL = os.environ.get("BIZLEAP_LOCAL_API_URL", "http://localhost:8001/api")


def main():
    try:
        resp = requests.post(
            f"{BASE_URL}/auth/register",
            json={
                "name": "Smoke Test",
                "email": os.environ.get("BIZLEAP_SMOKE_EMAIL", "smoke@example.com"),
                "password": os.environ.get("BIZLEAP_SMOKE_PASSWORD", "password123"),
            },
            timeout=15,
        )
        print("Register status:", resp.status_code)
        print("Register response:", resp.text)
    except Exception as e:
        print("Register error:", str(e))

    try:
        resp = requests.get(f"{BASE_URL}/auth/me", timeout=15)
        print("Me status:", resp.status_code)
        print("Me response:", resp.text)
    except Exception as e:
        print("Me error:", str(e))


if __name__ == "__main__":
    main()
