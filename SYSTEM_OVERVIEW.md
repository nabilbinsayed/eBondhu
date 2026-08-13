# eBondhu — Comprehensive System Architecture & Presentation Overview

> **Document Purpose**: This document serves as an exhaustive, self-contained technical and presentation reference for **eBondhu**. It contains all system details, architectural specs, database schemas, API contracts, algorithmic workflows, and a **complete 12-slide presentation deck breakdown** with speaker notes for slide generation.

---

## 📋 Table of Contents
1. [Executive Summary & Core Philosophy](#1-executive-summary--core-philosophy)
2. [Presentation Slide Deck Map (Slide-by-Slide)](#2-presentation-slide-deck-map-slide-by-slide)
3. [System Architecture & Data Flow](#3-system-architecture--data-flow)
4. [Deep-Dive Feature & Algorithmic Specifications](#4-deep-dive-feature--algorithmic-specifications)
   - [4.1 Dynamic Mascot Companion ("Bondhu")](#41-dynamic-mascot-companion-bondhu)
   - [4.2 Adaptive Intake & Rule Engine (`questionEngine.js`)](#42-adaptive-intake--rule-engine-questionenginejs)
   - [4.3 Psychometric Stress Scaling (PSS-10)](#43-psychometric-stress-scaling-pss-10)
   - [4.4 Interactive Self-Care & Focus Suite](#44-interactive-self-care--focus-suite)
   - [4.5 Habit & Goal Tracking System](#45-habit--goal-tracking-system)
   - [4.6 Reflective Journaling & Gratitude Logging](#46-reflective-journaling--gratitude-logging)
   - [4.7 Analytics, Insights & Telemetry Engine (`insightTemplates.js`)](#47-analytics-insights--telemetry-engine-insighttemplatesjs)
   - [4.8 Safety, Ethics & Crisis Audit Logging](#48-safety-ethics--crisis-audit-logging)
5. [Complete Relational Database Schema](#5-complete-relational-database-schema)
6. [API Specification & Endpoint Reference](#6-api-specification--endpoint-reference)
7. [Security, Privacy & Non-Clinical Guardrails](#7-security-privacy--non-clinical-guardrails)

---

## 1. Executive Summary & Core Philosophy

University students and young adults face escalating mental health challenges, ranging from chronic academic stress and burnout to social isolation and fragmented daily habits. Traditional mental wellness applications often suffer from high drop-off rates due to two primary issues:
1. **Survey Fatigue**: Rigid, lengthy daily questionnaires that burden users.
2. **Passive Tracking**: Data logging without immediate, actionable coping mechanisms.

**eBondhu** ("bondhu" means *friend* in Bangla) bridges this gap by offering a full-stack, data-driven mental wellness web platform. It pairs standard psychometric measurement (PSS-10) with an **adaptive micro-intake rule engine**, an **interactive on-screen mascot**, and an **actionable self-care toolkit** (meditation, box breathing, ambient soundscapes, Pomodoro focus).

---

## 2. Presentation Slide Deck Map (Slide-by-Slide)

Use this section to automatically generate presentation slides or structure your presentation speech.

```
+-------------------------------------------------------------------------------+
|                             SLIDE DECK OVERVIEW                               |
+-------------------------------------------------------------------------------+
| Slide 1: Title & Introduction        | Slide 7: Interactive Coping Tools      |
| Slide 2: Problem Statement           | Slide 8: Goals, Journaling & Gratitude |
| Slide 3: The Solution: eBondhu       | Slide 9: Analytics & Data Portability  |
| Slide 4: System Architecture         | Slide 10: Safety & Crisis Auditing    |
| Slide 5: Adaptive Intake Engine      | Slide 11: Tech Stack & Code Quality   |
| Slide 6: PSS-10 & Mascot System      | Slide 12: Future Roadmap & Summary    |
+-------------------------------------------------------------------------------+
```

---

### 🎬 Slide 1: Title & Introduction
* **Slide Title**: eBondhu — Your Interactive Mental Wellbeing Companion
* **Subtitle**: A Data-Driven, Adaptive Self-Care & Stress Management Platform
* **Key Visuals**: Product Logo, Mascot "Bondhu" Illustration, Client-Server Badges.
* **Key Content**:
  * Full-stack web application designed for student mental wellness.
  * Combines psychometrics, micro-check-ins, self-care tools, and AI-style companionship.
* **Speaker Notes**:
  > *"Good day everyone. Today we present eBondhu, an interactive digital companion built to address student stress and mental wellness through adaptive data intake and real-time self-care tools."*

---

### 🎬 Slide 2: Problem Statement
* **Slide Title**: The Crisis of Student Stress & App Fatigue
* **Key Content**:
  * **High Burnout**: Over 60% of university students report severe stress during academic terms.
  * **Survey Fatigue**: Traditional wellness apps ask long, repetitive questionnaires causing 80%+ 30-day drop-off.
  * **Lack of Actionable Coping**: Apps log mood data but fail to deliver instant, contextual relief when stress spikes.
* **Speaker Notes**:
  > *"Students are overwhelmed by academic pressures, yet existing wellness apps suffer from high abandon rates because filling out lengthy surveys feels like homework."*

---

### 🎬 Slide 3: The Solution — eBondhu
* **Slide Title**: eBondhu — Empathetic, Adaptive & Actionable
* **Key Content**:
  * **Adaptive Micro-Intake**: Asks maximum 4 smart micro-questions per day based on 8 key domains.
  * **Dynamic Companion**: "Bondhu", an expressive mascot that changes mood and tone with the user's stress level.
  * **Instant Coping Tools**: Direct connection from assessment results to box breathing, guided meditation, and Pomodoro focus blocks.
  * **Privacy & Security**: SQLite local persistence, JWT sessions, zero third-party data tracking.
* **Speaker Notes**:
  > *"eBondhu turns passive tracking into an active, friendly dialogue. It caps check-ins at 4 questions a day and instantly provides actionable coping tools."*

---

### 🎬 Slide 4: System Architecture
* **Slide Title**: Full-Stack Decoupled Architecture
* **Key Content**:
  * **Frontend**: React 19, Vite 8, React Router 7, Glassmorphism CSS design system.
  * **Backend**: Node.js, Express 5 REST API, pure server-side rule engine.
  * **Database**: SQLite with parameterized SQL queries for fast, reliable data persistence.
  * **Auth**: Dual-flow Authentication via JWT and Google OAuth 2.0.
* **Speaker Notes**:
  > *"Our system is built on React 19 and Express 5, using a lightweight SQLite database to ensure fast load times and complete user privacy."*

---

### 🎬 Slide 5: Adaptive Intake Engine (`questionEngine.js`)
* **Slide Title**: Smart Rule-Based Micro-Intake
* **Key Content**:
  * **8 Wellbeing Domains**: Sleep, Motivation, Stress, Connection, Focus, Energy, Habits, Mood.
  * **Progressive Severity**: Escalates gently from `light` → `medium` → `deep` questions only when low domain scores are flagged.
  * **Strict Daily Cap**: Capped at 4 questions/day to guarantee zero survey fatigue.
  * **Algorithmic Routing**: Directly routes low-scoring users to specific tools (e.g., Low Sleep → Guided Body Scan).
* **Speaker Notes**:
  > *"The heart of our adaptive check-in is a pure server-side rule engine. It targets the user's lowest-scoring areas and suggests targeted tools once the daily 4-question cap is reached."*

---

### 🎬 Slide 6: Psychometrics & The Mascot System
* **Slide Title**: PSS-10 Stress Bands & Bondhu the Companion
* **Key Content**:
  * **Perceived Stress Scale (PSS-10)**: Standardized clinical scale yielding 3 score bands:
    - 🟢 **Low Stress (0–13)**: Encouraging & celebratory mascot state.
    - 🟡 **Moderate Stress (14–26)**: Gentle relaxation nudges.
    - 🔴 **High Stress (27–40)**: Calming mascot avatar, guided breathing prompts, crisis resources.
  * **Dynamic Expressions**: Mascot visual avatar shifts expressions, colors, and ticker copy in real time.
* **Speaker Notes**:
  > *"We implement the clinically validated PSS-10 scale. The result drives our visual mascot Bondhu, who changes expressions and offer tailored empathy."*

---

### 🎬 Slide 7: Interactive Self-Care & Focus Suite
* **Slide Title**: Instant Coping & Productivity Tools
* **Key Content**:
  * 🧘 **Guided Meditation**: 4 pre-loaded audio/visual scripts (*Grounding*, *Body Scan*, *Loving-Kindness*, *Breath Focus*) + timer.
  * 🫁 **Box Breathing Trainer**: Pace-guided expanding visual circles for 4-4-4-4, 4-7-8, and Deep Calm cadences.
  * 🎧 **Ambient Soundscapes**: Multi-track audio mixer (Rain, Waves, Forest, Fireplace, White Noise, Cafe).
  * ⏱️ **Pomodoro Timer**: Work/break cycle manager integrated with background soundscapes.
* **Speaker Notes**:
  > *"Rather than just tracking stress, eBondhu equips users with interactive tools right when they need them—including guided meditation, box breathing, ambient soundscapes, and focus timers."*

---

### 🎬 Slide 8: Goals, Journaling & Gratitude
* **Slide Title**: Building Habits & Emotional Reflection
* **Key Content**:
  * 🎯 **Weekly Goals**: Categorized habit setting (Physical, Emotional, Academic, Social) with streak counters.
  * 📖 **Reflective Journal**: Mood-tagged Markdown text editor with instant preview and `.md` file export.
  * 🙏 **Gratitude Logger**: Daily "Three Good Things" prompt creating a positive reflection timeline.
* **Speaker Notes**:
  > *"Users build resilience through weekly goal streaks, mood-tagged markdown journal entries, and a daily gratitude log."*

---

### 🎬 Slide 9: Analytics & Data Portability
* **Slide Title**: Visual Trends & Exportable Reports
* **Key Content**:
  * 📈 **Dashboard Analytics**: Mood line charts, category domain radar, activity heatmaps, consistency scores.
  * 💡 **Rule-Driven Insights (`insightTemplates.js`)**: Server-generated advice cards based on historical patterns.
  * 📤 **Data Export**: Complete data portability with zero-dependency CSV export and formatted PDF report generation (`jsPDF`).
* **Speaker Notes**:
  > *"Our insights dashboard visualizes long-term mood and habit trends. Users retain full ownership of their data with instant PDF and CSV exports."*

---

### 🎬 Slide 10: Safety, Ethics & Crisis Support
* **Slide Title**: Ethical Boundaries & Emergency Protocols
* **Key Content**:
  * 🆘 **Region-Aware Crisis Modal**: One-tap access to national suicide prevention helplines and emergency hotlines.
  * 🔒 **Audit Telemetry**: Every access of crisis resources is logged server-side (`/api/crisis`) with admin management (`/api/admin/crises`).
  * 🛡️ **Non-Clinical Guardrails**: Clear terms ensuring eBondhu is used as a self-care study aid, not psychiatric therapy.
* **Speaker Notes**:
  > *"Safety is paramount. We surface region-aware crisis helplines at any moment, while maintaining server-side audit logs for crisis modal access."*

---

### 🎬 Slide 11: Tech Stack & Engineering Excellence
* **Slide Title**: Modern Web Engineering & Code Quality
* **Key Content**:
  * **Clean Modular Architecture**: Decoupled client and server `package.json` setup.
  * **ESLint 9 Flat Config**: Strict code quality enforcement across React hooks and async handlers.
  * **Automated Unit Testing**: Tests covering auth endpoints (`auth.test.js`) and question engine logic (`questionEngine.test.js`).
* **Speaker Notes**:
  > *"Built with modern web standards, eBondhu enforces strict ESLint 9 rules, modular React component architecture, and comprehensive unit tests."*

---

### 🎬 Slide 12: Future Scope & Conclusion
* **Slide Title**: Future Roadmap & Impact Summary
* **Key Content**:
  * **Future Scope**:
    - LLM-backed personalized conversational agent replacing static rule banks.
    - Mobile PWA offline support with background push notifications.
    - Integration with wearable biometrics (heart rate variability tracking).
  * **Conclusion**: eBondhu delivers an empathetic, intelligent, and complete wellbeing ecosystem for modern students.
* **Speaker Notes**:
  > *"In summary, eBondhu transforms student wellness tracking into a friendly, adaptive experience. In the future, we plan to integrate LLM orchestration and biometric wearables. Thank you!"*

---

## 3. System Architecture & Data Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Client as React 19 SPA
    participant Server as Express 5 Server
    participant Engine as questionEngine.js
    participant DB as SQLite DB

    User->>Client: Open Dashboard
    Client->>Server: GET /api/checkins/next (Bearer Token)
    Server->>DB: Fetch today's checkins & baseline profile
    DB-->>Server: Profile & checkin history
    Server->>Engine: pickNextQuestion({ profile, checkins })
    Engine-->>Server: Next question OR { done: true, recommendation }
    Server-->>Client: Return question payload / feature route
    Client->>User: Display micro-question / Mascot recommendation card
```

---

## 4. Deep-Dive Feature & Algorithmic Specifications

### 4.1 Dynamic Mascot Companion ("Bondhu")
* **State Logic**: Evaluates `latestAssessment.stress_band`, `todayCheckins.length`, and active goal completion.
* **Avatar Mapping**:
  - `happy`: Low stress score (<14) or recent goal completed.
  - `caring`: Moderate stress score (14–26).
  - `calming`: High stress score (27+).
  - `focused`: Pomodoro timer active.

### 4.2 Adaptive Intake & Rule Engine (`questionEngine.js`)
* **8 Domains**: `sleep`, `motivation`, `stress`, `connection`, `focus`, `energy`, `habits`, `mood`.
* **Daily Cap**: `DAILY_CAP = 4`.
* **Severity Levels**:
  - `light`: Soft introductory questions (e.g., *"How rested do you feel today?"*).
  - `medium`: Specific diagnostic questions (e.g., *"Roughly how many hours did you sleep last night?"*).
  - `deep`: Root-cause questions (e.g., *"Did you struggle to fall asleep or stay asleep?"*).
* **Action Map**: When the 4-question cap is reached, `ACTIONS[domain][scoreBand]` maps the result to a concrete frontend route (e.g., `/meditation`, `/pomodoro`, `/journal`, `/gratitude`).

### 4.3 Psychometric Stress Scaling (PSS-10)
* Standard 10-item questionnaire measuring perceived stress over the past month.
* Items 4, 5, 7, and 8 are reverse-scored (`4 - value`).
* Total score range: `0 - 40`.
  - `0 - 13`: Low Stress
  - `14 - 26`: Moderate Stress
  - `27 - 40`: High Stress

### 4.4 Interactive Self-Care & Focus Suite
* **Guided Meditation**: Audio scripts with visual breath rings and phrase tickers.
* **Box Breathing**: Cadence timer enforcing 4s Inhale, 4s Hold, 4s Exhale, 4s Hold.
* **Soundscapes**: Web Audio API / HTML5 Audio multi-channel ambient mixer with volume faders.
* **Pomodoro Timer**: State machine switching between Focus (25 min), Short Break (5 min), and Long Break (15 min).

### 4.5 Analytics & Insight Generation (`insightTemplates.js`)
* Analyzes weekly trends, goal completion percentages, and mood trajectories.
* Dynamically generates rule-based advice cards (e.g., *"You've logged 3 high-focus Pomodoros this week—keep up the momentum!"*).

---

## 5. Complete Relational Database Schema

```sql
-- 1. Users Table
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  google_id TEXT UNIQUE,
  name TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Assessments Table (PSS-10)
CREATE TABLE assessments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  score INTEGER NOT NULL,
  stress_band TEXT NOT NULL,
  answers TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 3. Profiling Table (8-Domain Baseline)
CREATE TABLE profiling (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE NOT NULL,
  sleep INTEGER, motivation INTEGER, stress INTEGER,
  connection INTEGER, focus INTEGER, energy INTEGER,
  habits INTEGER, mood INTEGER,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 4. Checkins Table (Micro-questions)
CREATE TABLE checkins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  domain TEXT NOT NULL,
  question_id TEXT NOT NULL,
  value INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 5. Goals Table
CREATE TABLE goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  target_per_week INTEGER DEFAULT 1,
  current_progress INTEGER DEFAULT 0,
  streak INTEGER DEFAULT 0,
  is_completed BOOLEAN DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 6. Journal Entries Table
CREATE TABLE journal_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT,
  content TEXT NOT NULL,
  mood_tag TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 7. Gratitude Logs Table
CREATE TABLE gratitude_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  entry_1 TEXT NOT NULL,
  entry_2 TEXT,
  entry_3 TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 8. Breathing Sessions Table
CREATE TABLE breathing_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  pattern TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL,
  completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 9. Crisis Audit Logs Table
CREATE TABLE crisis_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  region TEXT,
  accessed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
```

---

## 6. API Specification & Endpoint Reference

| Category | Method | Path | Auth | Description |
|---|---|---|---|---|
| **Auth** | `POST` | `/api/auth/register` | No | Create email/password account |
| **Auth** | `POST` | `/api/auth/login` | No | Authenticate user & issue JWT |
| **Auth** | `POST` | `/api/auth/google` | No | Google OAuth 2.0 token sign-in |
| **Auth** | `GET` | `/api/auth/me` | Yes | Get authenticated user info |
| **Assessments** | `GET` | `/api/assessments` | Yes | List PSS-10 history |
| **Assessments** | `POST` | `/api/assessments` | Yes | Submit PSS-10 responses & calculate band |
| **Profile** | `GET` | `/api/profile` | Yes | Get 8-domain intake baseline |
| **Profile** | `PUT` | `/api/profile` | Yes | Update 8-domain baseline |
| **Checkins** | `GET` | `/api/checkins/next` | Yes | Get next adaptive micro-question |
| **Checkins** | `POST` | `/api/checkins` | Yes | Submit daily micro-question answer |
| **Goals** | `GET` | `/api/goals` | Yes | Retrieve user active goals |
| **Goals** | `POST` | `/api/goals` | Yes | Create new weekly goal |
| **Goals** | `PUT` | `/api/goals/:id` | Yes | Update goal progress / streak |
| **Journals** | `GET` | `/api/journals` | Yes | Get mood-tagged journal entries |
| **Journals** | `POST` | `/api/journals` | Yes | Save journal entry |
| **Gratitude** | `GET` | `/api/gratitude` | Yes | Get gratitude timeline entries |
| **Gratitude** | `POST` | `/api/gratitude` | Yes | Save "Three Good Things" entry |
| **Insights** | `GET` | `/api/insights/summary` | Yes | Get aggregated trends & insight cards |
| **Crisis** | `POST` | `/api/crisis` | Yes | Audit log crisis modal access |
| **Admin** | `GET` | `/api/admin/crises` | Yes | List crisis accesses (Admin only) |

---

## 7. Security, Privacy & Non-Clinical Guardrails

* **Data Encryption**: Passwords hashed with `bcrypt`. Session state signed via standard `jsonwebtoken` (JWT).
* **Prepared SQL**: SQLite database operations use parameterized binding to prevent SQL injection.
* **Privacy by Design**: No telemetry or user journal data is transmitted to external third-party tracking services.
* **Non-Clinical Boundary**: eBondhu is designed as a wellness self-care aid and study companion. Prominent disclaimers remind users that it does not replace clinical psychiatric intervention, and the Crisis modal is accessible from any page with a single click.
