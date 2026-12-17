import uuid

API = "/api/v1"


def test_register_login_and_me(client, make_user):
    user = make_user("me")

    me = client.get(f"{API}/users/me", headers=user["headers"])
    assert me.status_code == 200, me.text
    body = me.json()
    assert body["id"] == user["id"]
    assert body["email"] == user["email"]
    assert body["username"] == user["username"]
    assert body["email_confirmed"] is False


def test_register_conflicts(client, make_user):
    user = make_user("conflict")

    same_email = client.post(
        f"{API}/auth/register",
        json={
            "email": user["email"],
            "password": "TestPass123",
            "username": f"other_{uuid.uuid4().hex[:8]}",
        },
    )
    assert same_email.status_code == 409

    same_username = client.post(
        f"{API}/auth/register",
        json={
            "email": f"test-smoke-other-{uuid.uuid4().hex[:8]}@example.com",
            "password": "TestPass123",
            "username": user["username"],
        },
    )
    assert same_username.status_code == 409


def test_login_invalid_password(client, make_user):
    user = make_user("badpass")
    response = client.post(
        f"{API}/auth/login",
        json={"email": user["email"], "password": "WrongPass123"},
    )
    assert response.status_code == 401


def test_profile_update_limits(client, make_user):
    user = make_user("profile")

    ok = client.patch(
        f"{API}/users/me",
        headers=user["headers"],
        json={"display_name": "A" * 100, "bio": "b" * 500},
    )
    assert ok.status_code == 200, ok.text
    assert len(ok.json()["display_name"]) == 100
    assert len(ok.json()["bio"]) == 500

    too_long = client.patch(
        f"{API}/users/me",
        headers=user["headers"],
        json={"display_name": "A" * 101},
    )
    assert too_long.status_code == 422


def test_refresh_rotation_and_logout(client, make_user):
    user = make_user("refresh")

    refreshed = client.post(
        f"{API}/auth/refresh", json={"refresh_token": user["refresh_token"]}
    )
    assert refreshed.status_code == 200, refreshed.text
    pair = refreshed.json()
    assert pair["refresh_token"] != user["refresh_token"]

    old_reuse = client.post(
        f"{API}/auth/refresh", json={"refresh_token": user["refresh_token"]}
    )
    assert old_reuse.status_code == 401

    logout = client.post(f"{API}/auth/logout", json={"refresh_token": pair["refresh_token"]})
    assert logout.status_code == 200
    after_logout = client.post(
        f"{API}/auth/refresh", json={"refresh_token": pair["refresh_token"]}
    )
    assert after_logout.status_code == 401


def test_logout_all_revokes_every_session(client, make_user):
    user = make_user("logoutall")
    second = client.post(
        f"{API}/auth/login", json={"email": user["email"], "password": user["password"]}
    )
    assert second.status_code == 200

    response = client.post(f"{API}/auth/logout-all", headers=user["headers"])
    assert response.status_code == 200

    for refresh_token in (user["refresh_token"], second.json()["refresh_token"]):
        reuse = client.post(f"{API}/auth/refresh", json={"refresh_token": refresh_token})
        assert reuse.status_code == 401


def test_change_password(client, make_user):
    user = make_user("change")

    response = client.post(
        f"{API}/auth/change-password",
        headers=user["headers"],
        json={"current_password": user["password"], "new_password": "NewPassword123"},
    )
    assert response.status_code == 200, response.text

    old_login = client.post(
        f"{API}/auth/login",
        json={"email": user["email"], "password": user["password"]},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        f"{API}/auth/login",
        json={"email": user["email"], "password": "NewPassword123"},
    )
    assert new_login.status_code == 200

    wrong_current = client.post(
        f"{API}/auth/change-password",
        headers=user["headers"],
        json={"current_password": "nope", "new_password": "AnotherPass123"},
    )
    assert wrong_current.status_code == 400


def test_password_reset_by_code(client, make_user, db_fetchval):
    user = make_user("reset")

    forgot = client.post(f"{API}/auth/forgot-password", json={"email": user["email"]})
    assert forgot.status_code == 200, forgot.text

    code = db_fetchval(
        "SELECT code FROM password_reset_tokens "
        "WHERE user_id = $1 AND used = false ORDER BY created_at DESC LIMIT 1",
        uuid.UUID(user["id"]),
    )
    assert code

    reset = client.post(
        f"{API}/auth/reset-password",
        json={"email": user["email"], "code": code, "new_password": "ResetPass123"},
    )
    assert reset.status_code == 200, reset.text

    old_login = client.post(
        f"{API}/auth/login",
        json={"email": user["email"], "password": user["password"]},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        f"{API}/auth/login",
        json={"email": user["email"], "password": "ResetPass123"},
    )
    assert new_login.status_code == 200

    reuse = client.post(
        f"{API}/auth/reset-password",
        json={"email": user["email"], "code": code, "new_password": "ResetPass456"},
    )
    assert reuse.status_code == 400

    unknown = client.post(f"{API}/auth/forgot-password", json={"email": "nobody@example.com"})
    assert unknown.status_code == 200


def test_confirm_email_by_code(client, make_user, db_fetchval):
    user = make_user("code")
    code = db_fetchval(
        "SELECT code FROM email_confirm_tokens "
        "WHERE user_id = $1 AND used = false ORDER BY created_at DESC LIMIT 1",
        uuid.UUID(user["id"]),
    )
    assert code and len(code) == 6 and code.isdigit()

    wrong_code = "000000" if code != "000000" else "111111"
    invalid = client.post(
        f"{API}/auth/confirm-email",
        json={"email": user["email"], "code": wrong_code},
    )
    assert invalid.status_code == 400
    assert (
        db_fetchval(
            "SELECT attempts FROM email_confirm_tokens "
            "WHERE user_id = $1 AND used = false ORDER BY created_at DESC LIMIT 1",
            uuid.UUID(user["id"]),
        )
        == 1
    )

    confirmed = client.post(
        f"{API}/auth/confirm-email",
        json={"email": user["email"], "code": code},
    )
    assert confirmed.status_code == 200, confirmed.text

    me = client.get(f"{API}/users/me", headers=user["headers"])
    assert me.status_code == 200
    assert me.json()["email_confirmed"] is True

    again = client.post(
        f"{API}/auth/confirm-email",
        json={"email": user["email"], "code": code},
    )
    assert again.status_code == 200
    assert "already confirmed" in again.json()["message"].lower()


def test_confirm_email_rejects_malformed_code(client, make_user):
    user = make_user("barcode")
    response = client.post(
        f"{API}/auth/confirm-email",
        json={"email": user["email"], "code": "12ab"},
    )
    assert response.status_code == 422


def test_resend_confirmation_by_email(client, make_user, db_execute):
    user = make_user("resendmail")
    # Снимаем кулдаун: предыдущее письмо считаем использованным.
    db_execute(
        "UPDATE email_confirm_tokens SET used = true WHERE user_id = $1",
        uuid.UUID(user["id"]),
    )

    resent = client.post(f"{API}/auth/resend-confirmation", json={"email": user["email"]})
    assert resent.status_code == 200, resent.text
    assert "sent" in resent.json()["message"].lower()

    unknown = client.post(
        f"{API}/auth/resend-confirmation",
        json={"email": "nobody-resend@example.com"},
    )
    assert unknown.status_code == 200
    assert "если почта зарегистрирована" in unknown.json()["message"].lower()


def test_resend_confirmation_rate_limited(client, make_user):
    user = make_user("resendlimit")
    response = client.post(f"{API}/auth/resend-confirmation", headers=user["headers"])
    assert response.status_code == 429
    assert "retry-after" in {key.lower() for key in response.headers}


def test_confirm_email_by_code_via_get(client, make_user, db_fetchval):
    user = make_user("codeget")
    code = db_fetchval(
        "SELECT code FROM email_confirm_tokens "
        "WHERE user_id = $1 AND used = false ORDER BY created_at DESC LIMIT 1",
        uuid.UUID(user["id"]),
    )
    assert code and len(code) == 6

    # Фронтенд присылает код в параметре token: GET /auth/confirm-email?token=123456
    confirmed = client.get(f"{API}/auth/confirm-email", params={"token": code})
    assert confirmed.status_code == 200, confirmed.text

    me = client.get(f"{API}/users/me", headers=user["headers"])
    assert me.json()["email_confirmed"] is True


def test_confirm_email_by_code_via_get_with_email(client, make_user, db_fetchval):
    user = make_user("codegetmail")
    code = db_fetchval(
        "SELECT code FROM email_confirm_tokens "
        "WHERE user_id = $1 AND used = false ORDER BY created_at DESC LIMIT 1",
        uuid.UUID(user["id"]),
    )
    assert code

    wrong_code = "000000" if code != "000000" else "111111"
    invalid = client.get(
        f"{API}/auth/confirm-email",
        params={"email": user["email"], "code": wrong_code},
    )
    assert invalid.status_code == 400

    confirmed = client.get(
        f"{API}/auth/confirm-email",
        params={"email": user["email"], "code": code},
    )
    assert confirmed.status_code == 200, confirmed.text


def test_confirm_email_by_token_and_resend(client, make_user, db_fetchval):
    user = make_user("confirm")
    token = db_fetchval(
        "SELECT t.token FROM email_confirm_tokens t "
        "JOIN users u ON u.id = t.user_id "
        "WHERE u.id = $1 AND t.used = false "
        "ORDER BY t.created_at DESC LIMIT 1",
        uuid.UUID(user["id"]),
    )
    assert token

    confirmed = client.get(f"{API}/auth/confirm-email", params={"token": token})
    assert confirmed.status_code == 200, confirmed.text

    me = client.get(f"{API}/users/me", headers=user["headers"])
    assert me.status_code == 200
    assert me.json()["email_confirmed"] is True

    resend = client.post(f"{API}/auth/resend-confirmation", headers=user["headers"])
    assert resend.status_code == 200
    assert "already confirmed" in resend.json()["message"].lower()

