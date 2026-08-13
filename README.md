# eBondhu — Your Mental Wellbeing Companion

[![License: MIT](https.img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-green.svg)](https://expressjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-3-lightgrey.svg)](https://www.sqlite.org/)

**eBondhu** ("bondhu" means *friend* in Bangla) is a full-stack mental wellness web application designed for students and youth. It combines adaptive micro-check-ins, psychometric stress tracking (PSS-10), interactive self-care tools, and an empathetic visual mascot to support daily wellbeing.

> ⚠️ **eBondhu is a self-care study aid, not a clinical diagnostic tool.** In crisis situations, please contact local emergency helplines using the in-app **Crisis Support** button.

---

## 📄 Detailed System & Presentation Documentation

For a comprehensive, self-contained overview of the entire system architecture, algorithms, database schemas, and API contracts, see:

👉 **[SYSTEM_OVERVIEW.md](SYSTEM_OVERVIEW.md)**

---

## ✨ Key Features

* 🤖 **Dynamic Mascot Companion ("Bondhu")**: Visual on-screen companion that adapts expressions, tone, and encouraging messaging based on current stress levels.
* 🎯 **Adaptive Intake Engine**: Server-side rule engine (`questionEngine.js`) that prioritizes low-scoring wellbeing domains and caps daily micro-check-ins at 4 questions/day to avoid survey fatigue.
* 📊 **Psychometric Stress Scaling (PSS-10)**: Clinical 10-item Perceived Stress Scale producing score bands (Low, Moderate, High Stress) that drive application recommendations.
* 🧘 **Interactive Self-Care Suite**:
  * **Guided Meditation**: 4 timed scripts with audio visualizers & free mode.
  * **Box Breathing Trainer**: Pace-guided breathing animations (4-4-4-4, 4-7-8, Deep Calm).
  * **Ambient Soundscapes**: Multi-track audio machine (Rain, Ocean, Forest, Cafe, Fireplace).
  * **Pomodoro Focus Timer**: Customizable work/break cycles integrated with soundscapes.
* 📝 **Journaling & Gratitude**: Mood-tagged Markdown journal editor with `.md` export, alongside a daily "Three Good Things" gratitude logger.
* 📈 **Analytics & Insights**: Mood progression charts, activity heatmaps, rule-driven insight cards, and exportable PDF/CSV reports.
* 🆘 **Crisis Support**: Region-aware emergency helpline modal with server-side access audit logging.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 8, React Router 7, Lucide Icons, Vanilla CSS (Glassmorphism), jsPDF |
| **Backend** | Node.js, Express 5, SQLite (`sqlite`/`sqlite3`), JWT Authentication, Google OAuth 2.0 |
| **Tooling** | ESLint 9 (Flat Config), Concurrently |

---

## 📁 Project Structure

```
eBondhu/
├── SYSTEM_OVERVIEW.md          # Complete technical & presentation documentation
├── index.html                  # Vite SPA entry point
├── package.json                # Frontend dependencies & scripts
├── public/                     # Static assets
├── src/                        # React frontend components, pages, context, and styles
│   ├── components/             # Reusable UI widgets (Mascot, CrisisModal, DailyCheckin)
│   ├── context/                # AuthContext & ThemeContext
│   ├── pages/                  # Top-level SPA views (Dashboard, Assessment, Tools, Insights)
│   └── utils/                  # API client & assessment helpers
└── server/                     # Node.js Express backend
    ├── db.js                   # SQLite database schema & connection
    ├── questionEngine.js       # Adaptive check-in rule engine
    ├── insightTemplates.js     # Analytics insight generator
    ├── routes/                 # Express REST API routes
    └── server.js               # Express application entry
```

---

## 🚀 Quick Start

### 1. Prerequisites
* **Node.js 18+**
* **npm 9+**

### 2. Installation

```bash
# Clone the repository
git clone https://github.com/nabilbinsayed/eBondhu.git
cd eBondhu

# Install client dependencies
npm install

# Install server dependencies
npm --prefix server install
```

### 3. Environment Setup

Create `server/.env`:

```env
PORT=5000
JWT_SECRET=your_secret_jwt_key_here
GOOGLE_CLIENT_ID=your_google_oauth_client_id.apps.googleusercontent.com
```

### 4. Running the Application

Run both client and server concurrently:

```bash
npm run dev:all
```

* **Client**: `http://localhost:5173`
* **Server**: `http://localhost:5000`

---

## 📜 Available Scripts

| Command | Action |
|---|---|
| `npm run dev:all` | Run Vite client and Express server together |
| `npm run dev` | Run Vite client dev server only |
| `npm run dev:server` | Run Express server only |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview production bundle locally |
| `npm run lint` | Run ESLint across codebase |

---

## ⚖️ License & Disclaimer

* **License**: MIT License.
* **Disclaimer**: eBondhu is a student project for wellness tracking and self-care. It does not provide medical advice or psychiatric treatment.
