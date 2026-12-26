# The chat service of Chapter 28 in one file: core rules, an in-memory store and the HTTP layer.
from dataclasses import dataclass
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel
class NotAMember(Exception): ...
class InvalidMessage(Exception): ...
@dataclass(frozen=True)
class Message:
    chat_id: str; seq: int; sender: str; text: str; client_id: str
class InMemoryStore:                                     # adapter
    def __init__(self, members): self.members, self.log, self.seen = members, {}, {}
    def is_member(self, chat, user): return user in self.members.get(chat, ())
    def append(self, chat, sender, text, client_id):
        if (chat, client_id) in self.seen: return self.seen[chat, client_id]   # a retry: same message back
        log = self.log.setdefault(chat, [])
        m = Message(chat, len(log) + 1, sender, text, client_id)
        log.append(m); self.seen[chat, client_id] = m
        return m
    def after(self, chat, seq, limit): return self.log.get(chat, [])[seq:seq + limit]
class ChatService:                                       # core: rules only
    def __init__(self, store, max_len): self.store, self.max_len = store, max_len
    def send(self, chat, sender, text, client_id):
        if not self.store.is_member(chat, sender): raise NotAMember()
        text = text.strip()
        if not text or len(text) > self.max_len: raise InvalidMessage("empty or too long")
        return self.store.append(chat, sender, text, client_id)
    def history(self, chat, user, after=0, limit=50):
        if not self.store.is_member(chat, user): raise NotAMember()
        return self.store.after(chat, after, min(limit, 100))
class SendBody(BaseModel): text: str
def build(members, max_len=4096):
    app, service = FastAPI(), ChatService(InMemoryStore(members), max_len)
    @app.post("/chats/{chat_id}/messages", status_code=201)
    def send(chat_id: str, body: SendBody, x_user: str = Header(), idempotency_key: str = Header()):
        try: m = service.send(chat_id, x_user, body.text, idempotency_key)
        except NotAMember: raise HTTPException(404, "chat not found")
        except InvalidMessage as e: raise HTTPException(422, str(e))
        return {"seq": m.seq, "text": m.text}
    @app.get("/chats/{chat_id}/messages")
    def history(chat_id: str, after: int = 0, limit: int = 50, x_user: str = Header()):
        try: items = service.history(chat_id, x_user, after, limit)
        except NotAMember: raise HTTPException(404, "chat not found")
        return {"items": [{"seq": m.seq, "sender": m.sender, "text": m.text} for m in items]}
    @app.get("/healthz")
    def health(): return {"status": "ok"}
    return app
