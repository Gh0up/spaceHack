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


def test_comment_replies_flow(client, make_user):
    alice = make_user("replies_a")
    bob = make_user("replies_b")
    carol = make_user("replies_c")

    post_id = client.post(
        f"{API}/posts", headers=alice["headers"], data={"text": "thread"}
    ).json()["id"]

    parent = client.post(
        f"{API}/posts/{post_id}/comments",
        headers=bob["headers"],
        json={"text": "parent"},
    )
    assert parent.status_code == 201, parent.text
    parent_id = parent.json()["id"]

    reply = client.post(
        f"{API}/posts/{post_id}/comments",
        headers=carol["headers"],
        json={"text": "reply", "parent_id": parent_id},
    )
    assert reply.status_code == 201, reply.text
    reply_body = reply.json()
    assert reply_body["parent_id"] == parent_id
    assert reply_body["reply_to_comment_id"] == parent_id
    assert reply_body["reply_to"]["comment_id"] == parent_id
    assert reply_body["reply_to"]["author_username"] == bob["username"]

    # Совместимость с фронтендом: объект reply_to + camelCase.
    reply2 = client.post(
        f"{API}/posts/{post_id}/comments",
        headers=alice["headers"],
        json={
            "text": "reply via object",
            "reply_to": {
                "commentId": parent_id,
                "authorId": bob["id"],
                "authorName": "Test User",
                "authorUsername": bob["username"],
            },
        },
    )
    assert reply2.status_code == 201, reply2.text

    # Отдельный эндпоинт ответов: цель берётся из пути, поля тела игнорируются.
    nested = client.post(
        f"{API}/comments/{reply_body['id']}/replies",
        headers=alice["headers"],
        json={"text": "nested", "parent_id": parent_id},
    )
    assert nested.status_code == 201, nested.text
    nested_body = nested.json()
    assert nested_body["parent_id"] == reply_body["id"]
    assert nested_body["reply_to"]["comment_id"] == reply_body["id"]

    listed = client.get(f"{API}/posts/{post_id}/comments")
    assert listed.status_code == 200
    assert listed.json()["total"] == 4
    items = {item["id"]: item for item in listed.json()["items"]}
    assert items[parent_id]["replies_count"] == 2
    assert items[reply_body["id"]]["replies_count"] == 1
    assert items[reply_body["id"]]["reply_to"]["author_username"] == bob["username"]
    assert items[nested_body["id"]]["reply_to"]["comment_id"] == reply_body["id"]

    direct = client.get(f"{API}/comments/{parent_id}/replies")
    assert direct.status_code == 200
    assert direct.json()["total"] == 2

    other_post = client.post(
        f"{API}/posts", headers=alice["headers"], data={"text": "other thread"}
    ).json()["id"]
    bad_parent = client.post(
        f"{API}/posts/{other_post}/comments",
        headers=alice["headers"],
        json={"text": "bad parent", "parent_id": parent_id},
    )
    assert bad_parent.status_code == 400

    # Удаление родителя каскадно удаляет ответы и вложенные ответы.
    deleted = client.delete(f"{API}/comments/{parent_id}", headers=bob["headers"])
    assert deleted.status_code == 204
    after = client.get(f"{API}/posts/{post_id}/comments")
    assert after.status_code == 200
    assert after.json()["total"] == 0


def test_post_deletion_cascades_replies(client, make_user):
    alice = make_user("replies_post_del")
    bob = make_user("replies_post_del_b")

    post_id = client.post(
        f"{API}/posts", headers=alice["headers"], data={"text": "delete me"}
    ).json()["id"]
    parent = client.post(
        f"{API}/posts/{post_id}/comments",
        headers=bob["headers"],
        json={"text": "parent"},
    ).json()
    reply = client.post(
        f"{API}/posts/{post_id}/comments",
        headers=alice["headers"],
        json={"text": "reply", "reply_to_comment_id": parent["id"]},
    )
    assert reply.status_code == 201, reply.text

    assert client.delete(f"{API}/posts/{post_id}", headers=alice["headers"]).status_code == 204
    assert client.get(f"{API}/posts/{post_id}/comments").status_code == 404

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
