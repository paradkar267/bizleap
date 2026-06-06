import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def run():
    client = AsyncIOMotorClient('mongodb://localhost:27017')
    db = client['bizleap']
    result = await db.users.delete_many({"role": {"$ne": "admin"}})
    print(f"Deleted {result.deleted_count} non-admin user(s)")
    client.close()

asyncio.run(run())
