# DivUNO

UNO card game with live video calls. Minimal dark theme, 2–6 players per table, WebRTC + Socket.io.

## Flow

1. Open site → allow **camera & microphone**
2. Enter **name** → auto-assigned to a table (or create one)
3. **Lobby**: wait until at least 2 players (max 6)
4. **Table**: cards dealt, video grid shows everyone; play UNO and talk over video

## Tech

- **Backend**: Node, Express, Socket.io (game + WebRTC signaling)
- **Frontend**: React (Vite), Socket.io-client, SimplePeer (WebRTC)
- **Game**: In-memory UNO engine; tables and hands synced in real time

## Run locally

```bash
# Backend (port 4000)
cd backend && npm install && npm run dev

# Frontend (port 3000, HTTPS only, proxies /api and /socket.io to backend)
cd frontend && npm install && npm run dev
```

Open **https://localhost:3000** (accept the self-signed certificate warning once). Use two browser windows or other devices on the same Wi‑Fi to test.

**Network:** The dev server runs HTTPS only. In the terminal you’ll see **Network: https://192.168.x.x:3000**. Share that URL so others on your Wi‑Fi can join with camera and mic. They may need to accept the certificate warning once.

## Env (optional)

- `PORT` – backend port (default 4000)
- `HOST` – backend bind address (default 0.0.0.0)
- `VITE_SOCKET_URL` – leave empty for same-origin (Vite proxy)

## Game rules (short)

- Match top discard by **color**, **number**, or **action** (skip, reverse, draw 2).
- **Wild** / **Wild +4**: choose color; +4 forces next player to draw 4.
- **UNO**: say “UNO” when you have one card left (optional penalty if you forget).
- First to empty hand wins.
