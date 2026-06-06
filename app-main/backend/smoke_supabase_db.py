"""Supabase connectivity smoke check.

Requires SUPABASE_URL and SUPABASE_KEY in the environment or backend/.env.
Run manually with:
    python smoke_supabase_db.py
"""
import os

from dotenv import load_dotenv

try:
    import supabase
except ImportError as exc:
    raise SystemExit("Install backend requirements before running this smoke check.") from exc


load_dotenv()


def main():
    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_key = os.environ.get("SUPABASE_KEY")
    if not supabase_url or not supabase_key:
        raise SystemExit("SUPABASE_URL and SUPABASE_KEY are required.")

    print("Creating client...")
    client = supabase.create_client(supabase_url, supabase_key)
    print("Client created")

    try:
        res = client.table("users").select("*").limit(1).execute()
        print("Query success:", res.data)
    except Exception as e:
        print("Query failed:", str(e))


if __name__ == "__main__":
    main()
