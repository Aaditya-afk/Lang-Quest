# LangQuest FastAPI Server

A minimal WebSocket gateway compatible with the Next.js client `SocketProvider`.

## Endpoints
- `GET /` – health
- `WS  /ws` – WebSocket
  - Messages (JSON):
    - `{ "type": "join", "room": "lobby" }` – join room
    - `{ "type": "leave" }` – leave current room
    - `{ "type": "broadcast", "payload": { ... } }` – broadcast to room
    - `{ "type": "ping", "t": 123 }` – client heartbeat (server replies `pong`)
  - Server emits: `hello`, `joined`, `left`, `ping`, `pong`, `event`, `error`

## Run locally (Windows PowerShell)
```powershell
# 1) Create venv
python -m venv .venv

# 2) Activate
. .venv\Scripts\Activate.ps1

# 3) Install deps (from repo root)
pip install -r server/requirements.txt

# 4) Environment (required)
$env:JWT_SECRET = "change_me_for_dev"
# optional for development (bypass auth):
# $env:ALLOW_ANON_WS = "1"

# 5a) Start server when cwd is repo root
uvicorn server.main:app --reload --host 127.0.0.1 --port 8000

# 5b) Or when cwd is server/ directory
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

## Authentication
- `POST /auth/token` – issues a JWT with `sub` (username) and `exp` (1h). May include `rooms` for access control.
- `WS /ws` – requires a valid JWT by default (query param `?token=...`).
  - On missing/invalid token, server closes with code `1008`.
  - Set `ALLOW_ANON_WS=1` to allow anonymous connections during development.

Client appends `?token=...` automatically and auto-joins `lobby` when connected. Use the HUD buttons to connect/disconnect.
