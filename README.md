# eBondhu — Your Wellbeing Companion

A full-stack mental-wellness web app built as a university project. eBondhu ("bondhu" means *friend* in Bangla) helps you track your mental state, build healthy habits, and find calm on hard days.

> ⚠️ **eBondhu is a study aid, not a clinical tool.** If you are in crisis, please contact a local helpline or a mental-health professional. The in-app **Crisis** modal links to resources by region.

---

## Features

- **Daily check-in & assessment** — PSS-10 (Perceived Stress Scale) scoring produces a current stress band that drives the rest of the UI.
- **Goals** — Set, track, and complete weekly wellbeing goals with progress bars and streaks.
- **Journal** — Mood-tagged markdown journal entries, exportable as `.md` files.
- **Gratitude** — Daily "three good things" log with history.
- **Guided meditation** — 4 scripts (3-min grounding, 5-min body scan, 5-min loving-kindness, 10-min breath focus) paired with a box-breathing animation and a rotating phrase ticker. A free-mode timer is also available.
- **Pomodoro** — Customizable focus/break intervals with session counts.
- **Adaptive intake + daily check-ins** — A broad 8-domain profile questionnaire (sleep, motivation, stress, connection, focus, energy, habits, mood) collected during onboarding feeds a server-side rule engine that picks up to four daily micro-questions per day. The engine drills into low-scoring areas and surfaces relevant features (e.g. meditation for stress) once the daily cap is reached.
- **Trends / Insights** — A dedicated analytics page that aggregates mood, goals, journal, gratitude, and daily check-ins into hero stats, a mood-over-time line chart, a category distribution, a goals-fulfilment donut, consistency bars, a check-in heatmap, and personalised insight cards. Exportable as **CSV** (zero-dep) or **PDF** (via `jsPDF`).
- **Dynamic mascot** — Bondhu, the on-screen companion, changes expression and copy based on your current stress band.
- **Crisis resources** — Region-aware emergency contacts surfaced through a one-tap modal; every access is logged server-side.
- **Theme** — Light and dark themes with glassmorphism cards and motion.
- **Auth** — Email/password (JWT) and Google OAuth sign-in.

---

## Tech Stack

| Layer    | Tech                                                                |
| -------- | ------------------------------------------------------------------- |
| Client   | React 19, Vite 8, React Router 7, Lucide icons                      |
| Server   | Node.js, Express 5, SQLite (via `sqlite`/`sqlite3`), JWT, Google OAuth 2 |
| Tooling  | ESLint 9 (flat config), `concurrently` for dev orchestration        |

---

## Project Structure

```
eBondhu/
├── index.html                # Vite entry
├── vite.config.js
├── eslint.config.js
├── package.json              # Client deps + scripts
├── public/                   # Static assets served by Vite
├── src/
│   ├── App.jsx               # Router + theme/auth providers
│   ├── main.jsx              # ReactDOM root
│   ├── index.css             # Global styles + design tokens
│   ├── assets/               # Images, mascot SVGs
│   ├── components/           # AppLayout, AuthGuard, CrisisModal, MascotWidget
│   ├── context/              # AuthContext, ThemeContext
│   ├── pages/                # Dashboard, Goals, Gratitude, Journal, ...
│   └── utils/                # api.js, assessment.js, meditationScripts.js
└── server/
    ├── server.js             # Express app
    ├── db.js                 # SQLite schema + helpers
    └── package.json          # Server deps
```

The client and server live in **separate `package.json` files** — install each independently.

---

## Prerequisites

- **Node.js 18+** (Vite 8 requires modern Node)
- **npm 9+** (bundled with Node 18)
- A Google account, *only* if you want OAuth sign-in to work (otherwise the email/password flow is fully functional).

---

## Setup

### 1. Install client dependencies

```bash
npm install
```

### 2. Install server dependencies

```bash
npm --prefix server install
```

### 3. Configure environment variables

Create `server/.env`:

```env
PORT=5000
JWT_SECRET=change-me-to-a-long-random-string
GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
```

| Variable           | Required | Notes                                                       |
| ------------------ | -------- | ----------------------------------------------------------- |
| `PORT`             | no       | Defaults to `5000`.                                         |
| `JWT_SECRET`       | yes      | Used to sign session tokens. The default in `server.js` is for development only — **change it in production**. |
| `GOOGLE_CLIENT_ID` | yes for OAuth | Get one from the Google Cloud Console → APIs & Services → Credentials. Email/password login still works without it. |

The client does not need any env vars — the Google OAuth client ID is currently read from the server config. If you wire it through `VITE_GOOGLE_CLIENT_ID`, remember that any `VITE_`-prefixed variable is exposed to the browser.

---

## Development

Run the client and server together:

```bash
npm run dev:all
```

This uses `concurrently` to start both processes with color-coded output:
- **client** — Vite dev server on `http://localhost:5173`
- **server** — Express on `http://localhost:5000`

Or run them separately in two terminals:

```bash
# Terminal 1 — client
npm run dev

# Terminal 2 — server
npm run dev:server
```

For server-side hot reload during development:

```bash
cd server
npm run dev      # uses nodemon
```

---

## Production Build

```bash
npm run build
```

Output goes to `dist/`. You can preview the production build locally with:

```bash
npm run preview
```

The static bundle expects the server to be running on port `5000` for API calls. Deploy the client to any static host (Netlify, Vercel, GitHub Pages, S3, etc.) and the server to any Node host (Render, Railway, Fly.io, EC2, etc.) — then point the client's API base URL at your server.

---

## Scripts

| Command                  | What it does                                          |
| ------------------------ | ----------------------------------------------------- |
| `npm run dev`            | Vite dev server (client only)                         |
| `npm run dev:server`     | Express server (server only)                          |
| `npm run dev:all`        | Client + server together via `concurrently`           |
| `npm run build`          | Production build into `dist/`                         |
| `npm run preview`        | Serve the production build locally                    |
| `npm run lint`           | Run ESLint across the project                         |

For the server (`cd server && ...`):

| Command        | What it does                              |
| -------------- | ----------------------------------------- |
| `npm start`    | Run the Express server                    |
| `npm run dev`  | Run with `nodemon` for auto-reload        |

---

## API Reference (high level)

All endpoints are prefixed with `/api`. Authenticated routes require an `Authorization: Bearer <token>` header.

| Endpoint                            | Method   | Purpose                                  |
| ----------------------------------- | -------- | ---------------------------------------- |
| `/api/auth/register`                | POST     | Create an account                        |
| `/api/auth/login`                   | POST     | Email/password sign-in                   |
| `/api/auth/google`                  | POST     | Google OAuth sign-in                     |
| `/api/auth/me`                      | GET      | Current user                             |
| `/api/assessments`                  | GET/POST | PSS-10 submissions + history             |
| `/api/profile`                      | GET/PUT  | 8-domain intake profile (sleep, mood…)   |
| `/api/checkins/next`                | GET      | Next adaptive question or recommendation |
| `/api/checkins`                     | POST     | Record a daily micro-check-in answer     |
| `/api/checkins/today`               | GET      | Today's answered questions               |
| `/api/insights/summary`             | GET      | Aggregated trends, goals, journal, gratitude, heatmap, insight cards |
| `/api/goals`                        | CRUD     | Wellbeing goals                          |
| `/api/journals`                     | GET/POST | Mood-tagged journal entries              |
| `/api/gratitude`                    | GET/POST | Daily gratitude logs                     |
| `/api/crisis`                       | POST     | Log a crisis-modal access                |
| `/api/admin/crises`                 | GET      | Admin-only: list crisis accesses         |

A "developer login" shortcut exists in development for quick testing:

```
POST /api/auth/developer   { "email": "you@example.com" }
```

It returns a JWT for any email without a password. **Disable or remove this in production.**

---

## Linting

```bash
npm run lint
```

The project uses ESLint 9 flat config (`eslint.config.js`) with `react-hooks`, `react-refresh`, and a few `react-hooks/set-state-in-effect` opt-outs where the pattern is intentional (e.g. resetting state on mount when a prop changes).

---

## License

MIT — see the project metadata. This is a student project, so feel free to fork and adapt it for your own learning.
