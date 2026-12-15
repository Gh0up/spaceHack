API = "/api/v1"


def test_likes_flow_and_feed_counts(client, make_user):
    alice = make_user("likes_a")
    bob = make_user("likes_b")

    post_id = client.post(
        f"{API}/posts", headers=alice["headers"], data={"text": "like me"}
    ).json()["id"]

    first = client.post(f"{API}/posts/{post_id}/like", headers=bob["headers"])
    assert first.status_code == 200
    assert first.json() == {"liked": True, "likes_count": 1}

    duplicate = client.post(f"{API}/posts/{post_id}/like", headers=bob["headers"])
    assert duplicate.status_code == 200
    assert duplicate.json()["likes_count"] == 1

    second = client.post(f"{API}/posts/{post_id}/like", headers=alice["headers"])
    assert second.json()["likes_count"] == 2

    likers = client.get(f"{API}/posts/{post_id}/likes")
    assert likers.status_code == 200
    assert likers.json()["total"] == 2
    assert {item["id"] for item in likers.json()["items"]} == {alice["id"], bob["id"]}

    feed = client.get(f"{API}/feed", headers=bob["headers"], params={"limit": 100})
    item = next(entry for entry in feed.json()["items"] if entry["id"] == post_id)
    assert item["likes_count"] == 2
    assert item["liked_by_me"] is True

    unlike = client.delete(f"{API}/posts/{post_id}/like", headers=bob["headers"])
    assert unlike.status_code == 200
    assert unlike.json() == {"liked": False, "likes_count": 1}

    repeat_unlike = client.delete(f"{API}/posts/{post_id}/like", headers=bob["headers"])
    assert repeat_unlike.status_code == 200
    assert repeat_unlike.json()["likes_count"] == 1

    missing = client.post(
        f"{API}/posts/00000000-0000-0000-0000-000000000000/like",
        headers=bob["headers"],
    )
    assert missing.status_code == 404


def test_comments_flow_and_permissions(client, make_user):
    alice = make_user("comments_a")
    bob = make_user("comments_b")

    post_id = client.post(
        f"{API}/posts", headers=alice["headers"], data={"text": "comment me"}
    ).json()["id"]

    created = client.post(
        f"{API}/posts/{post_id}/comments",
        headers=bob["headers"],
        json={"text": "  nice post  "},
    )
    assert created.status_code == 201, created.text
    comment = created.json()
    assert comment["text"] == "nice post"
    assert comment["author_id"] == bob["id"]
    assert comment["author_username"] == bob["username"]

    empty = client.post(
        f"{API}/posts/{post_id}/comments",
        headers=bob["headers"],
        json={"text": "   "},
    )
    assert empty.status_code == 400

    too_long = client.post(
        f"{API}/posts/{post_id}/comments",
        headers=bob["headers"],
        json={"text": "x" * 1001},
    )
    assert too_long.status_code == 422

    own = client.post(
        f"{API}/posts/{post_id}/comments",
        headers=alice["headers"],
        json={"text": "author comment"},
    )
    assert own.status_code == 201
    own_id = own.json()["id"]

    listed = client.get(f"{API}/posts/{post_id}/comments")
    assert listed.status_code == 200
    assert listed.json()["total"] == 2

    forbidden = client.delete(f"{API}/comments/{own_id}", headers=bob["headers"])
    assert forbidden.status_code == 403

    # Автор поста может удалять комментарии под своим постом.
    removed = client.delete(f"{API}/comments/{comment['id']}", headers=alice["headers"])
    assert removed.status_code == 204

    post = client.get(f"{API}/posts/{post_id}", headers=alice["headers"])
    assert post.json()["comments_count"] == 1

    deleted_post = client.delete(f"{API}/posts/{post_id}", headers=alice["headers"])
    assert deleted_post.status_code == 204
    assert client.get(f"{API}/posts/{post_id}/comments").status_code == 404
    assert client.get(f"{API}/posts/{post_id}/likes").status_code == 404
