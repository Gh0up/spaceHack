API = "/api/v1"


def test_friends_full_flow(client, make_user):
    alice = make_user("alice")
    bob = make_user("bob")

    search = client.get(
        f"{API}/friends/search",
        headers=alice["headers"],
        params={"q": bob["username"]},
    )
    assert search.status_code == 200
    assert any(item["id"] == bob["id"] for item in search.json())

    status = client.get(f"{API}/friends/status/{bob['id']}", headers=alice["headers"])
    assert status.status_code == 200
    assert status.json()["status"] == "none"

    sent = client.post(
        f"{API}/friends/requests",
        headers=alice["headers"],
        json={"to_user_id": bob["id"]},
    )
    assert sent.status_code == 201, sent.text
    request = sent.json()
    assert request["status"] == "pending"
    assert request["from_user_id"] == alice["id"]
    assert request["to_user_id"] == bob["id"]
    assert request["from_user"]["username"] == alice["username"]

    duplicate = client.post(
        f"{API}/friends/requests",
        headers=alice["headers"],
        json={"to_user_id": bob["id"]},
    )
    assert duplicate.status_code == 409

    self_request = client.post(
        f"{API}/friends/requests",
        headers=alice["headers"],
        json={"to_user_id": alice["id"]},
    )
    assert self_request.status_code == 400

    assert (
        client.get(f"{API}/friends/status/{bob['id']}", headers=alice["headers"]).json()[
            "status"
        ]
        == "pending"
    )
    assert (
        client.get(f"{API}/friends/status/{alice['id']}", headers=bob["headers"]).json()[
            "status"
        ]
        == "incoming"
    )

    incoming = client.get(f"{API}/friends/requests", headers=bob["headers"])
    assert incoming.status_code == 200
    assert [item["id"] for item in incoming.json()] == [request["id"]]

    outgoing = client.get(f"{API}/friends/requests/outgoing", headers=alice["headers"])
    assert outgoing.status_code == 200
    assert [item["id"] for item in outgoing.json()] == [request["id"]]

    wrong_accept = client.post(
        f"{API}/friends/requests/{request['id']}/accept", headers=alice["headers"]
    )
    assert wrong_accept.status_code == 403

    accepted = client.post(
        f"{API}/friends/requests/{request['id']}/accept", headers=bob["headers"]
    )
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["status"] == "accepted"

    for user, friend in ((alice, bob), (bob, alice)):
        friends = client.get(f"{API}/friends", headers=user["headers"])
        assert friends.status_code == 200
        assert any(item["id"] == friend["id"] for item in friends.json())

    removed = client.delete(f"{API}/friends/{bob['id']}", headers=alice["headers"])
    assert removed.status_code == 204
    assert (
        client.get(f"{API}/friends/status/{bob['id']}", headers=alice["headers"]).json()[
            "status"
        ]
        == "none"
    )


def test_friend_request_decline_and_cancel(client, make_user):
    alice = make_user("decline_a")
    bob = make_user("decline_b")

    sent = client.post(
        f"{API}/friends/requests",
        headers=alice["headers"],
        json={"to_user_id": bob["id"]},
    )
    request_id = sent.json()["id"]

    declined = client.post(
        f"{API}/friends/requests/{request_id}/decline", headers=bob["headers"]
    )
    assert declined.status_code == 200
    assert declined.json()["status"] == "declined"
    assert (
        client.get(f"{API}/friends/status/{bob['id']}", headers=alice["headers"]).json()[
            "status"
        ]
        == "none"
    )

    again = client.post(
        f"{API}/friends/requests",
        headers=alice["headers"],
        json={"to_user_id": bob["id"]},
    )
    assert again.status_code == 201

    cancelled = client.delete(
        f"{API}/friends/requests/{again.json()['id']}", headers=alice["headers"]
    )
    assert cancelled.status_code == 204
    assert client.get(f"{API}/friends/requests", headers=bob["headers"]).json() == []


def test_respond_endpoint(client, make_user):
    alice = make_user("respond_a")
    bob = make_user("respond_b")

    request_id = client.post(
        f"{API}/friends/requests",
        headers=alice["headers"],
        json={"to_user_id": bob["id"]},
    ).json()["id"]

    responded = client.post(
        f"{API}/friends/requests/{request_id}/respond",
        headers=bob["headers"],
        json={"accept": True},
    )
    assert responded.status_code == 200
    assert responded.json()["status"] == "accepted"

    repeat = client.post(
        f"{API}/friends/requests/{request_id}/respond",
        headers=bob["headers"],
        json={"accept": False},
    )
    assert repeat.status_code == 400


def test_public_profile_endpoint(client, make_user):
    alice = make_user("profile_a")
    bob = make_user("profile_b")

    post = client.post(
        f"{API}/posts", headers=bob["headers"], data={"text": "profile post"}
    )
    assert post.status_code == 201

    anonymous = client.get(f"{API}/users/{bob['id']}/profile")
    assert anonymous.status_code == 200
    data = anonymous.json()
    assert data["person"]["username"] == bob["username"]
    assert data["relation"] == "none"
    assert data["stats"]["posts"] >= 1
    assert any(item["id"] == post.json()["id"] for item in data["posts"])

    # Веб-клиент запрашивает профиль с limit=100 — бэкенд обязан это принимать.
    full = client.get(f"{API}/users/{bob['id']}/profile?limit=100")
    assert full.status_code == 200, full.text
    assert full.json()["person"]["id"] == bob["id"]

    too_big = client.get(f"{API}/users/{bob['id']}/profile?limit=101")
    assert too_big.status_code == 422

    # Свой профиль (как «Мой профиль» в вебе) — relation=self и те же посты.
    own = client.get(f"{API}/users/{bob['id']}/profile?limit=100", headers=bob["headers"])
    assert own.status_code == 200, own.text
    assert own.json()["relation"] == "self"
    assert any(item["id"] == post.json()["id"] for item in own.json()["posts"])

    request_id = client.post(
        f"{API}/friends/requests",
        headers=alice["headers"],
        json={"to_user_id": bob["id"]},
    ).json()["id"]
    client.post(f"{API}/friends/requests/{request_id}/accept", headers=bob["headers"])

    as_friend = client.get(f"{API}/users/{bob['id']}/profile", headers=alice["headers"])
    assert as_friend.status_code == 200
    data = as_friend.json()
    assert data["relation"] == "friend"
    assert data["mutual_friends"] >= 0
    assert any(item["id"] == alice["id"] for item in data["friends"])

