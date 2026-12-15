import io

from PIL import Image

API = "/api/v1"


def _png_bytes(color: tuple[int, int, int] = (123, 92, 255)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (48, 48), color).save(buffer, format="PNG")
    return buffer.getvalue()


def test_create_text_post_and_feed(client, make_user):
    user = make_user("posts")

    created = client.post(
        f"{API}/posts",
        headers=user["headers"],
        data={"text": "hello from tests"},
    )
    assert created.status_code == 201, created.text
    post = created.json()
    assert post["text"] == "hello from tests"
    assert post["author_id"] == user["id"]
    assert post["author_username"] == user["username"]
    assert post["likes_count"] == 0
    assert post["comments_count"] == 0
    assert post["liked_by_me"] is False

    feed = client.get(f"{API}/feed", headers=user["headers"], params={"limit": 100})
    assert feed.status_code == 200
    found = [item for item in feed.json()["items"] if item["id"] == post["id"]]
    assert found, "created post must be present in feed"
    assert found[0]["likes_count"] == 0

    single = client.get(f"{API}/posts/{post['id']}", headers=user["headers"])
    assert single.status_code == 200
    assert single.json()["id"] == post["id"]


def test_create_post_with_image(client, make_user):
    user = make_user("image")

    created = client.post(
        f"{API}/posts",
        headers=user["headers"],
        data={"text": "with a photo"},
        files={"file": ("photo.png", _png_bytes(), "image/png")},
    )
    assert created.status_code == 201, created.text
    post = created.json()
    assert post["image_url"].startswith("/uploads/posts/")

    image = client.get(post["image_url"])
    assert image.status_code == 200
    assert image.headers["content-type"].startswith("image/png")


def test_post_validation_errors(client, make_user):
    user = make_user("invalid")

    empty = client.post(f"{API}/posts", headers=user["headers"], data={})
    assert empty.status_code == 400

    wrong_type = client.post(
        f"{API}/posts",
        headers=user["headers"],
        data={"text": "bad file"},
        files={"file": ("note.txt", b"not an image", "text/plain")},
    )
    assert wrong_type.status_code == 415


def test_delete_post_permissions(client, make_user):
    author = make_user("author")
    stranger = make_user("stranger")

    created = client.post(
        f"{API}/posts",
        headers=author["headers"],
        data={"text": "delete me"},
    )
    post_id = created.json()["id"]

    forbidden = client.delete(f"{API}/posts/{post_id}", headers=stranger["headers"])
    assert forbidden.status_code == 403

    deleted = client.delete(f"{API}/posts/{post_id}", headers=author["headers"])
    assert deleted.status_code == 204

    missing = client.get(f"{API}/posts/{post_id}")
    assert missing.status_code == 404

