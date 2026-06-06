"""Supabase REST schema smoke check.

Requires SUPABASE_URL and SUPABASE_KEY in the environment or backend/.env.
Run manually with:
    python smoke_supabase_schema.py
"""
import os

import requests
from dotenv import load_dotenv


load_dotenv()


def main():
    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_key = os.environ.get("SUPABASE_KEY")
    if not supabase_url or not supabase_key:
        raise SystemExit("SUPABASE_URL and SUPABASE_KEY are required.")

    url = f"{supabase_url.rstrip('/')}/rest/v1/?apikey={supabase_key}"
    response = requests.get(url, timeout=15)
    response.raise_for_status()
    schema = response.json()
    print("tables:", list(schema.get("definitions", {}).keys()))


if __name__ == "__main__":
    main()
