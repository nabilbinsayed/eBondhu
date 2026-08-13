<div align="center">

# 🌿 eBondhu — Mental Wellbeing & Self-Care Platform

**An adaptive, privacy-first, full-stack mental wellness application for students and youth.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react&logoColor=black)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000.svg?logo=express&logoColor=white)](https://expressjs.com/)
[![Node](https://img.shields.io/badge/Node.js-20+-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57.svg?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF.svg?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tests](https://img.shields.io/badge/Tests-71%20Passing-brightgreen.svg)]()

[Key Features](#-key-features) • [System Architecture](#-system-architecture--documentation) • [Tech Stack](#%EF%B8%8F-tech-stack) • [Quick Start](#-quick-start) • [Security & Compliance](#-security--privacy-posture)

</div>

---

## 📖 Overview

**eBondhu** (*"Bondhu"* means *friend* in Bangla) is a full-stack, production-grade mental wellness web application designed to help users build daily self-care habits, monitor stress levels, and maintain focus. 

Combining **adaptive micro-checkins**, **clinical psychometric stress tracking (PSS-10, PHQ-9, GAD-7)**, an **empathic visual mascot ("Bondhu")**, and an **interactive self-care suite**, eBondhu provides personalized wellness guidance while safeguarding user privacy.

> ⚠️ **Crisis Disclaimer**: eBondhu is a self-care support platform, not a clinical diagnostic or medical emergency service. In crisis situations, please contact local emergency helplines using the in-app **Crisis Support** resource modal.

---

## 📄 Detailed System & Architecture Documentation

For complete, in-depth documentation covering system design, relational database schemas, adaptive intake algorithms, state inference mechanics, and REST API contracts, consult:

👉 **[SYSTEM_OVERVIEW.md](SYSTEM_OVERVIEW.md)** — Complete Technical Architecture & Specification  
👉 **[plans/README.md](plans/README.md)** — Implementation Audit & Refactoring Plans (Plans 001–025)

---

## ✨ Key Features

### 🤖 1. Dynamic Mascot Companion ("Bondhu")
* **Adaptive Expressions**: Bondhu dynamically alters visual expressions, emotional tone, and dialogue based on real-time stress and mood inputs.
* **Contextual Nudges**: Provides encouraging micro-copy across the app without intrusive notifications.

### 🎯 2. Adaptive Micro-Checkin & State Engine
* **Survey Fatigue Prevention**: Server-side rule engine (`questionEngine.js`) caps daily checkins at **4 questions/day**.
* **Prioritized Intake**: Automatically detects low-scoring wellbeing domains (sleep, stress, focus, motivation) and queues domain-specific follow-ups.
* **Deterministic State Inference**: Computes a 0–100 wellness score and state classification (`Optimal`, `Managing`, `At-Risk`, `Burnout Risk`).

### 📊 3. Clinical Psychometric Scales
* **Validated Instrument Rotation**: Rotates canonical clinical scales (**PSS-10**, **PHQ-9**, **GAD-7**) weekly so users are never overloaded.
* **Automated Escalation**: High severity scores (PHQ-9 ≥ 20, PSS ≥ 27) trigger immediate crisis support prompts and state overrides.

### 🧘 4. Interactive Self-Care Suite
* **Guided Meditation**: Timed audio meditation sessions with canvas visualizers and custom durations.
* **Box Breathing Trainer**: Pace-guided breathing animations supporting **4-4-4-4**, **4-7-8**, and **Deep Calm** rhythms.
* **Ambient Soundscapes**: Multi-track ambient sound generator (Rain, Ocean, Forest, Cafe, Fireplace).
* **Pomodoro Focus Timer**: Integrated work/break focus timer with soundscape sync and automatic task session increments.

### 📝 5. Reflective Journaling & Daily Gratitude
* **Markdown Journal Editor**: Mood-tagged journal editor supporting instant `.md` file exports.
* **Three Good Things**: Dedicated daily gratitude logger fostering positive psychology habits.
* **Distress Detection**: Client-side keyword monitoring that surfaces crisis support options when self-harm phrases are logged.

### 📈 6. Analytics, Heatmaps & Reports
* **Mood Progression Line Charts**: 7-day and 30-day interactive emotional trend charts.
* **Activity Heatmaps**: Visual grid tracking worst-domain scores and daily consistency streaks.
* **Exportable Data**: Therapist-friendly CSV and JSON history exports.

---

## 🛠️ Tech Stack

| Layer | Technologies & Libraries |
|---|---|
| **Frontend** | React 19, Vite 8, React Router 7, Lucide Icons, Vanilla Glassmorphism CSS, jsPDF, html2canvas |
| **Backend** | Node.js (v20+), Express 5, SQLite (`sqlite3` / `sqlite`), JWT Authentication, Google OAuth 2.0 |
| **Testing** | Node Native Test Runner (`node --test`), Supertest API Integration Testing (**71 total tests**) |
| **Architecture** | Route-level React Code-Splitting, RBAC Middleware, Bounded Index Queries |

---

## ⚡ Performance & Optimization Highlights

* **Code-Split Route Bundle**: Utilizes `React.lazy()` and `<Suspense>` boundaries across all 13 application views.
  - **Initial Bundle Size**: Reduced from **883 KB** down to **262 KB** (**~70% payload reduction**).
* **Bounded Query Execution**: `/api/insights/summary` queries are indexed and bounded to 90-day windows to maintain sub-50ms database response times.
* **Event-Driven Auth Sync**: Immediate window event broadcasting on HTTP `401`/`403` responses to eliminate stale client session states.

---

## 🛡️ Security & Privacy Posture

* **Role-Based Access Control (RBAC)**: All administrative endpoints (`/api/admin/crises`, `/api/admin/wellness-states`, `/api/admin/rollup`) are protected by server-side `is_admin` validation.
* **Environment-Scoped Developer Login**: Developer guest auth routes are strictly restricted to non-production environments (`NODE_ENV !== 'production'`).
* **Salted Password Hashing**: Passwords stored using PBKDF2 with unique per-user salts via Node `crypto`.
* **Zero Secret Leakage**: Strict environment variable checks (`JWT_SECRET`, `GOOGLE_CLIENT_ID`) required for production deployment.

---

## 📁 Directory Structure

```
eBondhu/
├── README.md                   # Project overview & documentation
├── SYSTEM_OVERVIEW.md          # Full technical architecture & algorithms specification
├── index.html                  # Vite SPA entry point
├── package.json                # Client dependencies & scripts
├── plans/                      # Self-contained refactoring plans (001–025)
│   ├── README.md               # Master execution index & status table
│   └── 018-025-*.md            # Production hardening & security plans
├── public/                     # Static assets & icons
├── src/                        # React Frontend Source
│   ├── components/             # UI components (Mascot, DailyCheckin, CrisisModal)
│   ├── context/                # State providers (AuthContext, MentalStateContext, ThemeContext)
│   ├── hooks/                  # Custom hooks (usePostCoreAction)
│   ├── pages/                  # SPA views (Dashboard, Journal, Goals, Tools, Insights)
│   ├── services/               # API client & telemetry service
│   ├── styles/                 # Modular CSS architecture
│   └── utils/                  # Assessment scoring & reminder helpers
└── server/                     # Node.js Express Backend
    ├── db.js                   # SQLite database schema & migrations
    ├── server.js               # Express application entry & route mounts
    ├── questionEngine.js       # Adaptive check-in rule engine
    ├── routes.test.js          # Supertest API integration tests
    ├── middleware/             # Auth & RBAC middleware
    ├── routes/                 # REST API endpoints
    └── scales/                 # Clinical scoring modules (PHQ-9, GAD-7, PSS)
```

---

## 🚀 Quick Start

### 1. Prerequisites
* **Node.js**: `v20.0.0` or higher
* **npm**: `v9.0.0` or higher

### 2. Installation

```bash
# 1. Clone the repository
git clone https://github.com/nabilbinsayed/eBondhu.git
cd eBondhu

# 2. Install client dependencies
npm install

# 3. Install server dependencies
npm --prefix server install
```

### 3. Environment Configuration

Create `server/.env`:

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=your_secure_random_jwt_secret_key_here
GOOGLE_CLIENT_ID=your_google_oauth_client_id.apps.googleusercontent.com
```

### 4. Running Locally

Run both the Vite client and Express server concurrently:

```bash
npm run dev:all
```

* **Client SPA**: `http://localhost:5173`
* **Express API**: `http://localhost:5000`

---

## 🧪 Running Automated Tests

eBondhu features a 71-test automated suite covering unit logic, scoring engines, and HTTP API endpoints:

```bash
# Run backend unit and Supertest integration tests
npm --prefix server test
```

```bash
# Run production build validation
npm run build
```

```bash
# Run ESLint check
npm run lint
```

---

## 📜 Available NPM Scripts

| Command | Action |
|---|---|
| `npm run dev:all` | Start Vite client & Express server concurrently |
| `npm run dev` | Start Vite client dev server only |
| `npm run dev:server` | Start Express server only |
| `npm run build` | Build optimized production bundle into `dist/` |
| `npm run preview` | Preview production bundle locally |
| `npm run lint` | Run ESLint check across client & server |
| `npm --prefix server test` | Execute 71-test Node.js test suite |

---

## ⚖️ License & Disclaimer

* **License**: [MIT License](LICENSE).
* **Disclaimer**: eBondhu is designed for personal mental wellness tracking and self-care support. It does not replace professional medical advice, clinical diagnosis, or psychiatric treatment.
