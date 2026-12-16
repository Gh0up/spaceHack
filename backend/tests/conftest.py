import asyncio
import os
import shutil
import tempfile
import uuid

# Важно: переменные окружения задаём до импорта app.*
UPLOAD_DIR = tempfile.mkdtemp(prefix="spacehack-test-uploads-")
os.environ["UPLOAD_DIR"] = UPLOAD_DIR
os.environ["SMTP_DRY_RUN"] = "true"

import asyncpg  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.config import settings  # noqa: E402
from app.main import app  # noqa: E402

API = "/api/v1"
TEST_EMAIL_LIKE = "test-smoke-%@example.com"


def _asyncpg_url() -> str:
    return settings.database_url.replace("+asyncpg", "")


async def _delete_test_users() -> None:
    conn = await asyncpg.connect(_asyncpg_url())
    try:
        await conn.execute("DELETE FROM users WHERE email LIKE $1", TEST_EMAIL_LIKE)
    finally:
        await conn.close()


def pytest_sessionstart(session) -> None:  # noqa: ANN001
    asyncio.run(_delete_test_users())


def pytest_sessionfinish(session, exitstatus) -> None:  # noqa: ANN001
    try:
        asyncio.run(_delete_test_users())
    finally:
        shutil.rmtree(UPLOAD_DIR, ignore_errors=True)


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def make_user(client):
    def _make(prefix: str = "user", password: str = "TestPass123") -> dict:
        suffix = uuid.uuid4().hex[:10]
        email = f"test-smoke-{prefix}-{suffix}@example.com"
        username = f"test_{prefix}_{suffix}"
        payload = {
            "email": email,
            "password": password,
            "username": username,
            "display_name": "Test User",
        }
        register = client.post(f"{API}/auth/register", json=payload)
        assert register.status_code == 201, register.text

        login = client.post(f"{API}/auth/login", json={"email": email, "password": password})
        assert login.status_code == 200, login.text
        pair = login.json()

        return {
            "id": register.json()["user"]["id"],
            "email": email,
            "username": username,
            "password": password,
            "access_token": pair["access_token"],
            "refresh_token": pair["refresh_token"],
            "headers": {"Authorization": f"Bearer {pair['access_token']}"},
        }

    return _make


@pytest.fixture()
def db_fetchval():
    def _fetch(query: str, *args):
        async def run():
            conn = await asyncpg.connect(_asyncpg_url())
            try:
                return await conn.fetchval(query, *args)
            finally:
                await conn.close()

        return asyncio.run(run())

    return _fetch


@pytest.fixture()
def db_execute():
    def _execute(query: str, *args):
        async def run():
            conn = await asyncpg.connect(_asyncpg_url())
            try:
                return await conn.execute(query, *args)
            finally:
                await conn.close()

        return asyncio.run(run())

    return _execute

