# Krikbuzz Live — System Architecture

Krikbuzz Live is a full-stack, real-time cricket match centre supporting **live international, India, and Indian domestic matches** alongside a 24/7 clearly badged **DEMO live match (`IND vs AUS`)** simulator, fan chat, match winner predictions, leaderboards, and a grounded AI match companion.

---

## 1. High-Level Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React 19 + Vite 6 · :5175)"]
        UI["Pages & Components<br/>(Dark/Light Theme, Tailwind v4)"]
        API_C["REST Client<br/>(src/services/api.js)"]
        WS_C["Socket.IO Client<br/>(src/services/socket.js)"]
    end

    subgraph Server["Backend (Node.js + Express 4 · :5000)"]
        EXPRESS["Express API<br/>(/api/*)"]
        IO["Socket.IO Server<br/>(/ws)"]
        SYNC["CricketData Sync Service<br/>(matchSync.service.js)"]
        SIM["DEMO Ball Simulator<br/>(matchSimulator.js)"]
        AI["Gemini & Stats AI<br/>(gemini.service.js / ask.controller.js)"]
        MAIL["Nodemailer SMTP<br/>(email.service.js)"]
    end

    subgraph Data["Hybrid Data Layer"]
        PG["PostgreSQL (Supabase)<br/>via Prisma 6.6<br/>(users & auth tokens)"]
        MONGO["MongoDB Atlas<br/>via Mongoose 9<br/>(matches, balls, chat, predictions)"]
    end

    subgraph External["External Services"]
        CD["CricketData.org / CricAPI<br/>(live scores, squads, scorecards)"]
        GEM["Google Gemini API<br/>(commentary & Q&A)"]
        SMTP["SMTP Provider<br/>(e.g. Gmail App Password)"]
    end

    UI --> API_C --> EXPRESS
    UI --> WS_C --> IO
    EXPRESS --> PG
    EXPRESS --> MONGO
    EXPRESS --> AI --> GEM
    EXPRESS --> MAIL --> SMTP
    SYNC --> CD
    SYNC --> MONGO
    SYNC --> IO
    SIM --> MONGO
    SIM --> AI
    SIM --> IO
    IO --> MONGO
```

In local development, Vite proxies both `/api` and `/ws` (with WebSocket upgrade enabled) from `:5175` to the backend on `:5000` (configured in `frontend/vite.config.js`).

---

## 2. Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React `19`, React Router DOM `7.4`, Vite `6.2`, Tailwind CSS `4.0` (`@tailwindcss/vite`), `lucide-react`, `socket.io-client` `4.8` |
| **Backend** | Node.js (`>=20`, ESM), Express `4.21`, Socket.IO `4.8`, Helmet `8.1`, CORS, Morgan, `dotenv` |
| **Auth & Relational DB** | PostgreSQL (Supabase) + Prisma `6.6`, `bcryptjs`, `jsonwebtoken` (JWT) |
| **Match & Real-Time DB** | MongoDB Atlas + Mongoose `9.13` |
| **AI & Messaging** | Google Gemini API (server-side only), Browser Web Speech API (`SpeechRecognition` & `speechSynthesis`), Nodemailer `11.4` |
| **External Data** | CricketData.org / CricAPI (`CRICKET_API_BASE_URL`) |

---

## 3. Repository Structure

```text
KRIKBUZZ/
├── architecture.md
├── backend/
│   ├── prisma/
│   │   └── schema.prisma              # PostgreSQL User model & Role enum
│   ├── src/
│   │   ├── app.js                     # Express app, Helmet, CORS, JSON limit, /api mount
│   │   ├── server.js                  # HTTP server, Socket.IO init, DB boot, background jobs
│   │   ├── config/
│   │   │   ├── db.js                  # Mongoose connect, SRV DNS fallback, 15s reconnect loop
│   │   │   ├── env.js                 # Typed env loader & dev JWT fallback
│   │   │   └── postgres.js            # Prisma client lifecycle
│   │   ├── controllers/
│   │   │   ├── ask.controller.js      # Grounded AI match Q&A (MongoDB stats + Gemini)
│   │   │   ├── auth.controller.js     # signup, login, me, forgot/reset/change password
│   │   │   ├── chat.controller.js     # Fan thread history & moderated message posting
│   │   │   ├── health.controller.js   # API health probe
│   │   │   ├── matches.controller.js  # List, detail, scorecard, squad, commentary, sync
│   │   │   └── prediction.controller.js # Match winner / next ball picks, summary, leaderboard
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js     # requireAuth (JWT), requireAdmin
│   │   │   ├── errorHandler.js        # 404 & centralized JSON error formatter
│   │   │   └── rateLimit.middleware.js # chatRateLimiter
│   │   ├── models/
│   │   │   ├── Match.js               # Real & DEMO match documents, innings, squads, scorecards
│   │   │   ├── Ball.js                # Ball-by-ball deliveries & commentary events
│   │   │   ├── ChatMessage.js         # Per-match fan thread messages
│   │   │   └── Prediction.js          # User predictions, targetSeq, settlement & points
│   │   ├── routes/
│   │   │   ├── index.js               # Mounts /health, /auth, /matches, /predictions
│   │   │   ├── auth.routes.js
│   │   │   ├── health.routes.js
│   │   │   ├── matches.routes.js
│   │   │   └── prediction.routes.js
│   │   ├── services/
│   │   │   ├── cricketApi/
│   │   │   │   ├── cache.js           # In-memory API caching
│   │   │   │   ├── cricketDataProvider.js # External API client & response normalizers
│   │   │   │   └── matchSync.service.js   # Scheduled sync, stale-live checks, WS broadcast
│   │   │   ├── commentary.service.js  # Ball-by-ball commentary generation
│   │   │   ├── email.service.js       # Nodemailer SMTP transport & placeholder guard
│   │   │   ├── gemini.service.js      # Server-side Gemini wrapper
│   │   │   ├── knownSquads.service.js # Cross-match real squad reuse when sheets lag
│   │   │   ├── moderation.service.js  # Fan chat text moderation
│   │   │   ├── playerPhoto.service.js # Player headshot lookup & persistence
│   │   │   └── prediction.service.js  # Prediction scoring & settlement logic
│   │   ├── simulator/
│   │   │   └── matchSimulator.js      # 24/7 DEMO live match engine (IND vs AUS)
│   │   ├── socket/
│   │   │   └── index.js               # Socket.IO rooms, missed-ball replay & broadcasters
│   │   └── utils/
│   │       └── matchCategory.js       # india_intl / international / india_state classification
│   └── .env.example
└── frontend/
    ├── index.html                     # Dark-mode pre-paint script (krikbuzz_theme_v2)
    ├── vite.config.js                 # Strict port 5175, /api & /ws proxies
    ├── public/
    │   ├── hero-stadium.jpg
    │   └── players/                   # Local captain portraits
    └── src/
        ├── App.jsx                    # Router, AuthProvider, SplashLoader, alerts state
        ├── main.jsx                   # React root + ThemeProvider
        ├── index.css                  # Tailwind v4 theme tokens & broadcast animations
        ├── context/
        │   ├── AuthContext.jsx        # JWT session state & /auth/me hydration
        │   └── ThemeContext.jsx       # Dark (default) / Light theme persistence
        ├── hooks/
        │   └── usePlayerPhotos.js     # Lazy player photo fetching
        ├── services/
        │   ├── api.js                 # Fetch wrapper for all REST endpoints
        │   └── socket.js              # Socket.IO client factory (/ws)
        ├── pages/
        │   ├── HomePage.jsx           # Hero, Match Center carousel, tabs & right rail
        │   ├── MatchesPage.jsx        # Schedule overview, category filters & Demo Live card
        │   ├── MatchDetailsPage.jsx   # Standalone match view (/matches/:matchId)
        │   ├── SectionPages.jsx       # /predictions, /leaderboard, /chat, /ask
        │   ├── AuthPages.jsx          # /login, /signup, /forgot-password, /reset-password
        │   └── NotFoundPage.jsx
        └── components/
            ├── Layout.jsx             # Navbar, theme toggle, notifications, auth menu
            ├── ScoreboardHero.jsx     # Live ticking clock, scores, CRR/RRR/Target
            ├── LiveTabView.jsx        # Active batters/bowler, commentary & AI listen button
            ├── ChaseCalculator.jsx    # Interactive What-If Chase Simulator
            ├── SquadsTabView.jsx      # Team squads, player avatars & refresh action
            ├── ScorecardAndFielding.jsx # Full innings scorecard & field placement view
            ├── PredictionCard.jsx     # Winner picks (+25 pts) & backing percentages
            ├── LeaderboardPanel.jsx   # Ranked fan standings
            ├── FanChatAndAI.jsx       # Moderated Fan Thread & voice-enabled Match AI
            ├── MatchBadges.jsx        # TeamLogo, BallBadge & helpers
            ├── SplashLoader.jsx       # Initial rotating bat splash screen
            ├── NotificationBell.jsx   # Live match & prediction settlement alerts
            ├── CricketTriviaCard.jsx
            ├── ApiHealthCard.jsx
            ├── MatchInsights.jsx
            └── PitchReplayStage.jsx
```

---

## 4. Hybrid Data Model

Krikbuzz Live deliberately splits **user identity** and **high-churn match telemetry** across two databases:

### PostgreSQL (Prisma) — `users`
- **`id`**: UUID primary key (`@default(uuid())`)
- **`name`**: `VarChar(60)`
- **`email`**: Unique `VarChar(255)`
- **`password_hash`**: `bcryptjs` hash (cost `12`)
- **`role`**: Enum `fan | admin` (server always forces `fan` on signup)
- **`reset_token_hash` / `reset_token_expires_at`**: Single-use 15-minute SHA-256 reset token fields
- **`created_at` / `updated_at`**

### MongoDB Atlas (Mongoose)
| Collection / Model | Purpose | Key Indexes & Notes |
| --- | --- | --- |
| `Match` | Stores real synced matches and the `demo` match, including `battingTeam`, `bowlingTeam`, `activeBatters`, `activeBowler`, `inningsSummaries`, `squads`, and `scorecardInnings`. | `matchId` unique. Real matches and `isDemo` are kept strictly separated in API counts and queries. |
| `Ball` | Delivery-level events for ball-by-ball commentary, over summaries, and WebSocket replay. | Unique compound index `(matchId, seq)`. |
| `ChatMessage` | Per-match moderated fan discussion messages. | Index `(matchId, createdAt DESC)`. `userId` stored as a string to link seamlessly to PostgreSQL UUIDs. |
| `Prediction` | Fan picks (`match_winner`, `next_ball`), settlement status, and points awarded. | Unique compound index `(userId, matchId, matchCycle, predictionType, targetSeq)`. |

### MongoDB Resilience (`backend/src/config/db.js`)
- Validates `MONGODB_URI` against placeholder strings before connecting.
- Automatically retries with public DNS resolvers (`8.8.8.8`, `1.1.1.1`) if Windows/ISP DNS blocks `mongodb+srv://` SRV lookups.
- On startup failure, `startMongoReconnectLoop` retries every **15 seconds** and starts the simulator + external sync automatically once connected.

---

## 5. REST API Surface (`/api`)

| Group | Method & Path | Auth | Description |
| --- | --- | --- | --- |
| **Health** | `GET /api/health` | Public | Server and database connectivity check |
| **Auth** | `POST /api/auth/signup` | Public | Creates `fan` user in PostgreSQL, returns JWT |
| | `POST /api/auth/login` | Public | Verifies bcrypt password, returns JWT |
| | `GET /api/auth/me` | JWT | Returns current authenticated user |
| | `POST /api/auth/forgot-password` | Public | Issues 15m SHA-256 reset token; sends SMTP email if configured, else returns `devResetUrl` only when `NODE_ENV !== 'production'` |
| | `POST /api/auth/reset-password` | Public | Validates token hash & expiry, updates password, clears token |
| | `POST /api/auth/change-password` | JWT | In-app password update requiring `currentPassword` verification |
| **Matches** | `GET /api/matches` | Public | Filtered match list (`status`, `category`, `limit`) + counts |
| | `GET /api/matches/:id` | Public | Full match detail (falls back to known real squads via `knownSquads.service.js`) |
| | `GET /api/matches/:id/scorecard` | Public | Detailed innings scorecard |
| | `GET /api/matches/:id/squad` | Public | Squads and player metadata |
| | `GET /api/matches/:id/commentary` | Public | Stored ball-by-ball commentary |
| | `GET /api/matches/:id/balls` | Public | Raw delivery events |
| | `POST /api/matches/player-photos` | Public | Resolves cached/fetched player headshots |
| | `POST /api/matches/sync` | Admin | Triggers an immediate CricketData sync |
| | `POST /api/matches/:id/simulate` | Admin | Manually advances match simulation |
| **Social & AI** | `GET /api/matches/:id/chat` | Public | Fetches recent chat history |
| | `POST /api/matches/:id/chat` | JWT + Rate Limit | Moderates, persists, and broadcasts chat message |
| | `POST /api/matches/:id/ask` | Public | Answers match questions strictly from stored MongoDB stats (enhanced by Gemini when configured) |
| **Predictions** | `POST /api/predictions` / `POST /api/matches/:id/predictions` | JWT | Creates a prediction (`match_winner` or `next_ball`) |
| | `GET /api/predictions/my` | JWT | Authenticated user's picks and total points |
| | `GET /api/predictions/summary` | Public | Crowd pick distribution percentages |
| | `GET /api/predictions/leaderboard` / `GET /api/matches/:id/leaderboard` | Public | Top ranked fans by settled points |

---

## 6. Real-Time WebSocket Flow (`/ws`)

Socket.IO runs on the same HTTP server under path **`/ws`**. Clients join match-specific rooms (`match:<matchId>`) and pass the last seen delivery sequence number (`since`) so reconnections never drop a ball.

```mermaid
sequenceDiagram
    participant C as React Client
    participant WS as Socket.IO (/ws)
    participant DB as MongoDB (Ball)
    participant S as Simulator / Sync

    C->>WS: connect(?matchId=...&since=42)
    WS->>WS: socket.join("match:<matchId>")
    WS->>DB: Ball.find({ matchId, seq: { $gt: 42 } }).sort({ seq: 1 }).limit(200)
    DB-->>WS: Missed balls (43, 44...)
    WS-->>C: emit("ball", missedBall)
    S->>WS: broadcastBallEvent / broadcastRealMatchUpdate
    WS-->>C: emit("ball" | "commentary" | "chat" | "prediction_settled" | "match_update")
```

### Socket Events
- **`ball`**: New delivery + updated match snapshot (room-scoped).
- **`commentary`**: Asynchronous AI commentary enrichment for a specific `seq` (room-scoped).
- **`chat`**: Newly posted fan chat message (room-scoped).
- **`prediction_settled`**: Settled predictions & awarded points (room-scoped).
- **`match_update`**: Real synced match updates emitted globally, including `wentLive` metadata so clients viewing the `DEMO` match can automatically switch to a newly live real match.

---

## 7. Key Data Pipelines & Safety Guards

1. **DEMO Live Simulator (`matchSimulator.js`)**:
   - Auto-starts on boot unless `ENABLE_DEMO_SIMULATOR=false`.
   - Emits realistic deliveries every `BALL_INTERVAL_MS` (`3000ms` default) for `matchId = 'demo'` (`IND vs AUS`), ensuring all live UI features (commentary, simulator, predictions, chat, AI Q&A) remain testable 24/7.
2. **Real Match Sync (`cricketApi/matchSync.service.js`)**:
   - Pulls international, India, and Indian domestic matches from CricketData.org on `CRICKET_SYNC_INTERVAL_MS`.
   - Classifies matches into `india_intl`, `international`, and `india_state` (`utils/matchCategory.js`).
   - Protects the UI against stale live statuses and placeholder `TBC vs TBC` upcoming fixtures.
   - Never leaks API keys or quota warnings to the frontend UI.
3. **Squad Continuity (`knownSquads.service.js`)**:
   - When an upcoming or newly started match lacks an official playing XI sheet, reuses verified players from recent MongoDB matches of the same team (`squadSource: 'recent_match'`).
4. **Grounded Match AI (`ask.controller.js`)**:
   - Pulls authoritative match scores, active batters, and matching innings scorecards from MongoDB and passes them to Gemini server-side with strict instructions not to fabricate unlisted events or players.
5. **Email Service (`email.service.js`)**:
   - Uses Nodemailer when `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS` contain real (non-placeholder) credentials, automatically stripping spaces from Gmail App Passwords.
   - In local development without valid SMTP credentials, `/forgot-password` cleanly skips email sending and redirects directly to `/reset-password?token=...` with a single-use 15-minute token.

---

## 8. Frontend Routes & UX Architecture

| Route | Page | Purpose |
| --- | --- | --- |
| `/` | `HomePage` | Featured match hero, **Around the World** live carousel (`All`, `Demo Live`, `India Intl`, `International`, `India State`), tabs (`Live`, `Players`, `Scorecard`, `Fielding`, `Simulator`), and right rail (`Predictions`, `Leaderboard`, `Fan Thread`, `Match AI`). |
| `/matches` | `MatchesPage` | Full schedule across live, upcoming, and completed matches with category filtering and quick link to `Demo Live`. |
| `/matches/category/:categorySlug` | `MatchesPage` | Category-scoped schedule view. |
| `/matches/:matchId` | `MatchDetailsPage` | Dedicated match page with `Overview`, `Players & Squads`, `Scorecard`, `Commentary`, and `Simulator` tabs. |
| `/predictions` | `PredictionsPage` | Standalone match-winner prediction center. |
| `/leaderboard` | `LeaderboardPage` | Standalone fan standings. |
| `/chat` | `ChatPage` | Standalone moderated fan thread. |
| `/ask` | `AskPage` | Standalone voice-enabled Match AI assistant. |
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | `AuthPages` | Unified theme-aware authentication flow. |

- **Theme system:** Defaults to **Dark Mode** via `<html class="dark">` and an inline pre-paint script (`krikbuzz_theme_v2`); toggles cleanly between Dark and Light modes from the header.
- **Instant navigation:** Module-level stale-while-revalidate caches in `HomePage.jsx`, `MatchesPage.jsx`, and `FanChatAndAI.jsx` keep tab switches snappy while refreshing in the background.

---

## 9. Environment Variables (`backend/.env`)

See [backend/.env.example](backend/.env.example) for the template. Never commit real `.env` files or secrets.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV`, `PORT`, `CLIENT_ORIGIN` | Yes | Server mode, listening port (`5000`), and comma-separated CORS origins |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `DATABASE_URL` | Yes | PostgreSQL connection string for Prisma |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Yes (`JWT_SECRET` required in prod) | Token signing secret and expiry (`7d`) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional | Enables Gemini-powered commentary and Q&A |
| `DEMO_MATCH_ID`, `BALL_INTERVAL_MS`, `ENABLE_DEMO_SIMULATOR` | Optional | Controls the `DEMO` live simulator |
| `CRICKET_API_KEY`, `CRICKET_API_BASE_URL`, `CRICKET_SYNC_INTERVAL_MS` | Optional | Enables live external match syncing |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | Enables real SMTP password reset emails |

---

## 10. Local Development Startup

```bash
# 1. Backend (:5000)
cd backend
npm install
npx prisma generate
npx prisma db push
npm run dev

# 2. Frontend (:5175)
cd frontend
npm install
npm run dev
```

Verify the stack via `GET http://localhost:5000/api/health` and open `http://localhost:5175`.
