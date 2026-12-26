from fastapi.testclient import TestClient
from app import build
def H(user, key="k"): return {"x-user": user, "idempotency-key": key}
def client(): return TestClient(build({"c7": {"ada", "bruno"}}, max_len=20))
def test_send_and_read():
    c = client(); r = c.post("/chats/c7/messages", json={"text": "  hi Bruno  "}, headers=H("ada", "k1"))
    assert r.status_code == 201 and r.json() == {"seq": 1, "text": "hi Bruno"}
    assert c.get("/chats/c7/messages", headers={"x-user": "bruno"}).json()["items"][0]["text"] == "hi Bruno"
def test_retry_is_idempotent():
    c = client(); a, b = (c.post("/chats/c7/messages", json={"text": "hi"}, headers=H("ada", "same")).json() for _ in range(2))
    assert a == b
def test_outsider_gets_404(): assert client().post("/chats/c7/messages", json={"text": "hi"}, headers=H("eve")).status_code == 404
def test_too_long_rejected(): assert client().post("/chats/c7/messages", json={"text": "x" * 21}, headers=H("ada")).status_code == 422
def test_health(): assert client().get("/healthz").json() == {"status": "ok"}
