from __future__ import annotations

import asyncio
import json
import time
from typing import Dict, Set

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi import Body
import logging
from fastapi.middleware.cors import CORSMiddleware
import os
import jwt
from pydantic import BaseModel, Field
from typing import List, Optional

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
logger = logging.getLogger("langquest.ws")

app = FastAPI(title="LangQuest Server", version="0.1.0")

JWT_SECRET = os.getenv("JWT_SECRET", "dev_super_secret_change_me")
JWT_ALG = "HS256"

@app.post("/auth/token")
async def issue_token(payload: dict = Body(...)):
    username = str(payload.get("username") or "guest")
    rooms = payload.get("rooms")
    if isinstance(rooms, list):
        try:
            rooms = [str(r) for r in rooms]
        except Exception:
            rooms = None
    else:
        rooms = None
    now = int(time.time())
    claims = {"sub": username, "iat": now, "exp": now + 3600}
    if rooms:
        claims["rooms"] = rooms
    token = jwt.encode(claims, JWT_SECRET, algorithm=JWT_ALG)
    return {"token": token}

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"]
    ,
    allow_headers=["*"],
)


class Room:
    def __init__(self, room_id: str):
        self.id = room_id
        self.clients: Set[WebSocket] = set()
        self.names: Dict[WebSocket, str] = {}

    def name_of(self, ws: WebSocket) -> str:
        return self.names.get(ws, "")

    async def broadcast(self, payload: dict):
        data = json.dumps(payload)
        dead: Set[WebSocket] = set()
        for ws in self.clients:
            try:
                await ws.send_text(data)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self.clients.discard(ws)
            self.names.pop(ws, None)


class Hub:
    def __init__(self):
        self.rooms: Dict[str, Room] = {}

    def room(self, room_id: str) -> Room:
        if room_id not in self.rooms:
            self.rooms[room_id] = Room(room_id)
        return self.rooms[room_id]


hub = Hub()


@app.get("/")
async def root():
    return {"ok": True, "service": "langquest", "ts": int(time.time() * 1000)}


# ---- Shadow Session ingest (lightweight) ----
class ShadowMistake(BaseModel):
    type: str
    excerpt: str
    penalty: int | None = 0
    startTime: float | None = None
    endTime: float | None = None


class ShadowSession(BaseModel):
    targetSentence: str = Field(default="")
    correctedText: str = Field(default="")
    mistakes: list[ShadowMistake] = Field(default_factory=list)
    pronScore: int | float = 0
    finalScore: int | float = 0
    duration: float | None = None
    createdAt: int | None = None
    user: str | None = None
    room: str | None = None


@app.post("/shadow/session")
async def shadow_session(payload: ShadowSession):
    now_ms = int(time.time() * 1000)
    created = payload.createdAt or now_ms
    # In a real setup, persist to DB here. For now, log and echo back.
    try:
        preview = {
            "targetSentence": (payload.targetSentence or "")[:80],
            "mistakes": len(payload.mistakes),
            "finalScore": payload.finalScore,
            "user": payload.user or "",
            "room": payload.room or "",
        }
        logger.info("shadow-session save=%s", preview)
    except Exception:
        pass
    return {"ok": True, "id": f"ss-{created}", "createdAt": created}


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws.accept()
    room: Room | None = None
    last_pong = time.time()
    # per-connection rate limiting windows
    join_times: list[float] = []
    broadcast_times: list[float] = []

    async def send(evt_type: str, payload: dict | None = None):
        data = {"type": evt_type, "ts": int(time.time() * 1000)}
        if payload is not None:
            data["payload"] = payload
        await ws.send_text(json.dumps(data))

    # Heartbeat task
    async def heartbeat():
        nonlocal last_pong
        try:
            while True:
                await asyncio.sleep(10)
                try:
                    await send("ping", {"t": int(time.time() * 1000)})
                except Exception:
                    break
                # if no pong for 30s, close
                if time.time() - last_pong > 30:
                    await ws.close(code=1001)
                    break
        except asyncio.CancelledError:
            pass

    hb_task = asyncio.create_task(heartbeat())

    try:
        # Auth: read token from query params and derive identity
        token = ws.query_params.get("token")
        identity_name = ""
        identity_user = ""
        identity_rooms: list[str] | None = None
        allow_anon = os.getenv("ALLOW_ANON_WS", "0") == "1"
        if not token and not allow_anon:
            await ws.send_json({"type": "error", "payload": {"reason": "auth_required"}})
            await ws.close(code=1008)
            return
        if token:
            try:
                data = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
                identity_name = str(data.get("sub") or "")
                identity_user = str(data.get("sub") or "")
                r = data.get("rooms")
                if isinstance(r, list):
                    try:
                        identity_rooms = [str(x) for x in r]
                    except Exception:
                        identity_rooms = None
            except Exception:
                if not allow_anon:
                    await ws.send_json({"type": "error", "payload": {"reason": "invalid_token"}})
                    await ws.close(code=1008)
                    return
                identity_name = ""
                identity_user = ""
                identity_rooms = None
        await send("hello", {"msg": "connected"})
        while True:
            raw = await ws.receive_text()
            try:
                msg = json.loads(raw)
            except Exception:
                await send("error", {"reason": "invalid_json", "id": None})
                continue

            mtype = msg.get("type")
            msg_id = msg.get("id")
            # send ACK for any message that carries an id
            if msg_id is not None:
                try:
                    await send("ack", {"id": msg_id})
                except Exception:
                    pass
            if mtype == "join":
                # rate limit joins: max 5 per 60s per connection
                now = time.time()
                join_times[:] = [t for t in join_times if now - t < 60]
                if len(join_times) >= 5:
                    retry_after = max(0, 60 - int(now - join_times[0]))
                    await send("error", {"reason": "rate_limited", "scope": "join", "retry_after": retry_after, "id": msg_id})
                    logger.warning("rate-limit join user=%s", identity_user or "")
                    continue
                join_times.append(now)
                rid = str(msg.get("room", "lobby"))[:64]
                name = str(msg.get("name") or identity_name or "")[:32].strip()
                # enforce room access if JWT has rooms claim
                if identity_rooms is not None and rid not in identity_rooms:
                    await send("error", {"reason": "forbidden_room", "room": rid, "id": msg_id})
                    logger.warning("join-denied room=%s user=%s reason=forbidden_room", rid, identity_user or "")
                    continue
                # leave previous
                if room is not None:
                    room.clients.discard(ws)
                    prev_name = room.name_of(ws)
                    if prev_name:
                        await room.broadcast({"type": "event", "payload": {"system": "left", "name": prev_name, "user": identity_user or "", "room": room.id}, "ts": int(time.time() * 1000)})
                        logger.info("client-left-prev room=%s name=%s", room.id, prev_name)
                room = hub.room(rid)
                room.clients.add(ws)
                if name:
                    room.names[ws] = name
                await send("joined", {"room": rid})
                # announce join
                if name:
                    await room.broadcast({"type": "event", "payload": {"system": "joined", "name": name, "user": identity_user or "", "room": rid}, "ts": int(time.time() * 1000)})
                logger.info("client-joined room=%s name=%s", rid, name or "")
            elif mtype == "leave":
                if room is not None and ws in room.clients:
                    room.clients.discard(ws)
                    nm = room.name_of(ws)
                    await send("left", {"room": room.id})
                    if nm:
                        await room.broadcast({"type": "event", "payload": {"system": "left", "name": nm, "user": identity_user or "", "room": room.id}, "ts": int(time.time() * 1000)})
                    logger.info("client-left room=%s name=%s", room.id, nm or "")
                    room.names.pop(ws, None)
                    room = None
            elif mtype == "ping":
                last_pong = time.time()
                await send("pong", {"t": msg.get("t", int(time.time() * 1000))})
            elif mtype == "broadcast":
                payload = msg.get("payload", {})
                if room is not None:
                    # rate limit broadcasts: max 20 per 10s per connection
                    now = time.time()
                    broadcast_times[:] = [t for t in broadcast_times if now - t < 10]
                    if len(broadcast_times) >= 20:
                        retry_after = max(0, 10 - int(now - broadcast_times[0]))
                        await send("error", {"reason": "rate_limited", "scope": "broadcast", "retry_after": retry_after, "id": msg_id})
                        logger.warning("rate-limit broadcast room=%s user=%s", room.id, identity_user or "")
                        continue
                    broadcast_times.append(now)
                    # payload size limit (serialized) 4KB
                    try:
                        if len(json.dumps(payload)) > 4096:
                            await send("error", {"reason": "payload_too_large", "limit": 4096, "id": msg_id})
                            logger.warning("broadcast-denied payload_too_large room=%s user=%s", room.id, identity_user or "")
                            continue
                    except Exception:
                        pass
                    # attach sender name if available
                    nm = room.name_of(ws)
                    if nm and isinstance(payload, dict):
                        payload = {**payload, "from": nm, "user": identity_user or ""}
                    await room.broadcast({"type": "event", "payload": payload, "ts": int(time.time() * 1000)})
                    try:
                        preview = payload if isinstance(payload, dict) else {"payload": str(payload)[:120]}
                    except Exception:
                        preview = {"payload": "<unserializable>"}
                    logger.info("broadcast room=%s from=%s payload=%s", room.id, nm or "", preview)
                else:
                    await send("error", {"reason": "not_in_room", "id": msg_id})
                    logger.warning("broadcast-denied reason=not_in_room")
            else:
                await send("error", {"reason": "unknown_type", "id": msg_id})
                logger.warning("msg-unknown type=%s", mtype)
    except WebSocketDisconnect:
        logger.info("client-disconnected")
    finally:
        hb_task.cancel()
        if room is not None and ws in room.clients:
            nm = room.name_of(ws)
            room.clients.discard(ws)
            if nm:
                await room.broadcast({"type": "event", "payload": {"system": "left", "name": nm, "user": identity_user if 'identity_user' in locals() else "", "room": room.id}, "ts": int(time.time() * 1000)})
                logger.info("client-left-final room=%s name=%s", room.id, nm)
            room.names.pop(ws, None)
