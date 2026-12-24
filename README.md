<<<<<<< HEAD
# Krikbuzz Live — Real-Time AI Cricket Match Centre

Clean two-folder setup so **`frontend/`** and **`backend/`** connect automatically with zero hassle.

```text
KRIKBUZZ/
├── frontend/          # React + Vite + Tailwind CSS UI (port 5175)
│   ├── .env           # VITE_API_BASE_URL= (empty in dev → auto-proxy to :5000)
│   ├── .env.example
│   ├── vite.config.js # Proxies /api and /ws -> http://localhost:5000
│   ├── public/        # favicon.ico, favicon.svg
│   └── src/
│       ├── components/
│       ├── context/
│       ├── data/
│       ├── pages/
│       └── services/  # api.js (REST) & socket.js (Socket.IO /ws)
├── backend/           # Node.js + Express + Socket.IO API (port 5000)
│   ├── .env           # Secrets ONLY here (MongoDB, Postgres, JWT, Gemini)
│   ├── .env.example
│   ├── prisma/        # PostgreSQL User schema (schema.prisma)
│   └── src/
│       ├── config/    # env.js, db.js (MongoDB Atlas), postgres.js (Prisma)
│       ├── controllers/
│       ├── middleware/
│       ├── models/    # Ball.js, ChatMessage.js, Match.js
│       ├── routes/
│       ├── services/  # gemini.service.js, commentary.service.js, moderation.service.js
│       ├── simulator/ # matchSimulator.js (auto 3s demo match)
│       └── socket/    # index.js (Socket.IO /ws + replay)
├── .gitignore
├── package.json       # Convenient root shortcut scripts
└── README.md
```

## How Frontend & Backend Connect

- **In Local Development:** `frontend/.env` leaves `VITE_API_BASE_URL=` empty. `frontend/vite.config.js` automatically forwards every `/api/*` request and `/ws` WebSocket connection from **`http://localhost:5175`** to **`http://localhost:5000`** (no CORS issues!).
- **In Production:** Set `VITE_API_BASE_URL=https://your-backend-url` in `frontend/.env` and `CLIENT_ORIGIN=https://your-frontend-url` in `backend/.env`.
- **Security:** Keep `MONGODB_URI`, `DATABASE_URL`, `JWT_SECRET`, and `GEMINI_API_KEY` **only in `backend/.env`** — never in `frontend/.env`.

## Run in 2 Terminals (Easy)

> **Windows PowerShell note:** Use `npm.cmd` if `npm` scripts are blocked by execution policy.

### 1. First-time setup (if needed)
```powershell
npm.cmd run install:all
```

Fill in the remaining keys in **`backend/.env`**:
- `MONGODB_URI` (live match, balls, commentary & fan chat)
- `DATABASE_URL` (`postgresql://...` URI for PostgreSQL auth — then run `npm.cmd run prisma:push`)
- `JWT_SECRET` (already auto-generated in `backend/.env`)
- `GEMINI_API_KEY` (for Ask the Match AI, commentary & chat moderation)

### 2. Terminal 1 — Start Backend (`http://localhost:5000`)
```powershell
npm.cmd run dev:backend
# (or: cd backend && npm.cmd run dev)
```

### 3. Terminal 2 — Start Frontend (`http://localhost:5175`)
```powershell
npm.cmd run dev:frontend
# (or: cd frontend && npm.cmd run dev)
```

Open **`http://localhost:5175`** — both apps are automatically connected!

## API Contract

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{"status":"ok"}` |
| `POST` | `/api/auth/signup` | Register user (PostgreSQL + Prisma + bcrypt) |
| `POST` | `/api/auth/login` | Login and return JWT + user |
| `GET` | `/api/auth/me` | Verify active Bearer token |
| `GET` | `/api/matches` | List active matches (`demo`) |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Fetch missed deliveries in order |
| `POST` | `/api/matches/:id/simulate` | Admin-only manual ball trigger |
| `GET` / `POST` | `/api/matches/:id/chat` | Load / send moderated fan chat (`5 msgs / 10s`, HTTP `422` on abuse) |
| `POST` | `/api/matches/:id/ask` | Ask the Match AI grounded in MongoDB stats |
| `WS` | `/ws?matchId=demo&since=<seq>` | Live ball stream, replay, commentary & chat |
=======
# KRIKBUZZ
>>>>>>> 2a0d4f1e03ffd3969856831635291b473477fd9e
