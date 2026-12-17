import io

from PIL import Image

API = "/api/v1"


def test_cards_list_is_private_for_each_user(client, make_user):
    alice = make_user("cards_scope_a")
    bob = make_user("cards_scope_b")

    alice_card = client.post(
        f"{API}/cards",
        headers=alice["headers"],
        json={"title": "Alice card", "template": "cosmic"},
    )
    assert alice_card.status_code == 201, alice_card.text
    bob_card = client.post(
        f"{API}/cards",
        headers=bob["headers"],
        json={"title": "Bob card", "template": "retro"},
    )
    assert bob_card.status_code == 201, bob_card.text

    alice_list = client.get(f"{API}/cards", headers=alice["headers"])
    assert alice_list.status_code == 200
    assert alice_list.json()["total"] == 1
    assert {item["id"] for item in alice_list.json()["items"]} == {alice_card.json()["id"]}

    bob_list = client.get(f"{API}/cards", headers=bob["headers"])
    assert bob_list.status_code == 200
    assert bob_list.json()["total"] == 1
    assert {item["id"] for item in bob_list.json()["items"]} == {bob_card.json()["id"]}

    assert client.get(f"{API}/cards").status_code == 401


def test_create_card_and_public_read(client, make_user):
    user = make_user("cards")
    created = client.post(
        f"{API}/cards",
        headers=user["headers"],
        json={
            "title": "Первый день на орбите",
            "subtitle": "Карточка воспоминания",
            "template": "cosmic",
        },
    )
    assert created.status_code == 201, created.text
    card = created.json()
    assert card["owner_id"] == user["id"]
    assert card["template"] == "cosmic"
    assert card["image_url"].startswith("/uploads/cards/")

    image = client.get(card["image_url"])
    assert image.status_code == 200
    assert image.headers["content-type"].startswith("image/jpeg")
    rendered = Image.open(io.BytesIO(image.content))
    assert rendered.size == (1080, 1350)
    assert rendered.format == "JPEG"

    listed = client.get(f"{API}/cards", headers=user["headers"])
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["items"][0]["id"] == card["id"]

    public = client.get(f"{API}/cards/{card['id']}")
    assert public.status_code == 200
    assert public.json()["title"] == card["title"]


def test_all_card_templates(client, make_user):
    user = make_user("templates")
    for template in ("cosmic", "retro", "minimal"):
        created = client.post(
            f"{API}/cards",
            headers=user["headers"],
            json={"title": f"Template {template}", "template": template},
        )
        assert created.status_code == 201, created.text
        assert created.json()["template"] == template
        assert created.json()["subtitle"] is None

    listed = client.get(f"{API}/cards", headers=user["headers"])
    assert listed.json()["total"] == 3


def test_card_validation_and_permissions(client, make_user):
    owner = make_user("cards_owner")
    stranger = make_user("cards_stranger")

    bad_template = client.post(
        f"{API}/cards",
        headers=owner["headers"],
        json={"title": "Bad", "template": "neon"},
    )
    assert bad_template.status_code == 422

    empty_title = client.post(
        f"{API}/cards",
        headers=owner["headers"],
        json={"title": "   ", "template": "cosmic"},
    )
    assert empty_title.status_code == 400

    too_long = client.post(
        f"{API}/cards",
        headers=owner["headers"],
        json={"title": "x" * 101, "template": "cosmic"},
    )
    assert too_long.status_code == 422

    card_id = client.post(
        f"{API}/cards",
        headers=owner["headers"],
        json={"title": "Private card", "template": "minimal"},
    ).json()["id"]

    forbidden = client.delete(f"{API}/cards/{card_id}", headers=stranger["headers"])
    assert forbidden.status_code == 403

    deleted = client.delete(f"{API}/cards/{card_id}", headers=owner["headers"])
    assert deleted.status_code == 204
    assert client.get(f"{API}/cards/{card_id}").status_code == 404
