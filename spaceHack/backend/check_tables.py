import asyncio
import asyncpg


async def main():
    for db in ("app", "postgres"):
        conn = await asyncpg.connect(f"postgresql://app:app@localhost:5432/{db}")
        rows = await conn.fetch(
            "SELECT schemaname, tablename FROM pg_tables "
            "WHERE schemaname NOT IN ('pg_catalog','information_schema') "
            "ORDER BY schemaname, tablename"
        )
        print(f"\n=== {db} ===")
        for r in rows:
            print(f"  {r['schemaname']}.{r['tablename']}")
        await conn.close()


asyncio.run(main())