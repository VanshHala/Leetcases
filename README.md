<div align="center">

# ⚡ LeetCases

**AI-Powered Competitive Programming Test Case Generator for LeetCode**

Generate 8 diverse, constraint-aware, adversarial test cases directly inside a Chrome Extension popup and inject them into LeetCode's testcase editor in one click.

![Chrome Extension](https://img.shields.io/badge/Chrome_Extension-Manifest_V3-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Neon_PostgreSQL-Caching-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-3.5_Flash-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)

</div>

---

## ✨ Features

- **Zero-friction problem detection** — Automatically reads the active LeetCode problem number, title, and meta description from the open tab (`document.title`, DOM fallback, and `meta[name="description"]`).
- **8 adversarial test cases per batch** — Uses Google Gemini (`gemini-3.5-flash`) with a competitive-programming test-setter prompt targeting edge, boundary, performance, duplicate, adversarial, and complex interaction scenarios.
- **Smart PostgreSQL caching** — Caches generated test case groups in Neon PostgreSQL. Up to **5 unique groups** are generated and stored per problem; subsequent requests serve a random cached group (`source: "database"`) for instant responses and lower API usage.
- **Resilient JSON parsing pipeline** — Strips Markdown fences, extracts JSON arrays defensively if extra text appears, unwraps object wrappers, and enforces strictly 8 test cases.
- **One-click Copy & Inject** — Copy all generated test cases to the clipboard or inject them straight into LeetCode's CodeMirror testcase box (`.cm-content[role="textbox"]`).
- **LeetCode-native dark UI** — Compact `400×550` popup styled to blend seamlessly with LeetCode's dark workspace.
- **Local dev fallback** — Automatically loads a sample problem (`#56 Merge Intervals`) when previewed outside the Chrome extension context.

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph Browser["Chrome Browser"]
        LC["LeetCode Problem Page (leetcode.com/problems/*)"]
        DOM["CodeMirror Testcase Box (.cm-content role=textbox)"]
        EXT["LeetCases Popup (React 19 + Vite, MV3)"]
    end

    subgraph Backend["Backend Server (Node.js + Express 5, Port 3000)"]
        API["REST API (server.js)"]
        DBMOD["PG Pool Client (db.js)"]
        GEN["Test Case Generator (gemini.js)"]
    end

    subgraph External["External Cloud Services"]
        PG[("Neon PostgreSQL (SSL Required)")]
        AI["Google Gemini API (gemini-3.5-flash)"]
    end

    EXT -- "1. chrome.scripting.executeScript" --> LC
    LC -- "problemNumber, title, description" --> EXT
    EXT -- "2. POST /api/generate" --> API
    API -- "3. Check / insert problem & count groups" --> DBMOD
    DBMOD <--> PG
    API -- "4a. Cache hit (count >= 5): random group" --> DBMOD
    API -- "4b. Cache miss (count < 5): generate 8 cases" --> GEN
    GEN <--> AI
    API -- "5. Store new group in testcase_groups" --> DBMOD
    API -- "6. JSON { source, testcases[8] }" --> EXT
    EXT -- "7. Inject via execCommand" --> DOM
```

---

## 🔄 End-to-End Request Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Popup as Extension Popup (App.jsx)
    participant Page as LeetCode Tab
    participant API as Express API (server.js)
    participant DB as Neon PostgreSQL (db.js)
    participant Gemini as Gemini API (gemini.js)

    User->>Popup: Open LeetCases extension
    Popup->>Page: Inject script to read title, problem # & meta description
    Page-->>Popup: { problemNumber, problemTitle, problemDescription }

    User->>Popup: Click "Generate Test Cases"
    Popup->>API: POST /api/generate
    API->>DB: INSERT INTO problems ... ON CONFLICT DO NOTHING
    API->>DB: SELECT COUNT(*) FROM testcase_groups WHERE problem_id = $1
    DB-->>API: groupCount

    alt groupCount >= 5 (Cache Hit)
        API->>DB: SELECT testcases ... ORDER BY RANDOM() LIMIT 1
        DB-->>API: Cached 8-testcase group
        API-->>Popup: 200 OK { source: "database", testcases }
    else groupCount < 5 (Generate Fresh)
        API->>Gemini: generateTestCases(problemNumber, problemDescription)
        Gemini-->>API: Strict JSON array of 8 strings
        API->>DB: INSERT INTO testcase_groups (problem_id, testcases)
        API-->>Popup: 200 OK { source: "gemini", testcases }
    end

    User->>Popup: Click "Copy" or "Inject"
    Popup->>Page: Focus .cm-content[role="textbox"] & insertText
    Page-->>User: Test cases ready in LeetCode runner
```

---

## 🧠 Gemini Parsing & Validation Pipeline

`backend/gemini.js` requests `application/json` output from `gemini-3.5-flash` and guards against occasional malformed or wrapped LLM responses before returning data to the API:

```mermaid
flowchart LR
    A["Raw Gemini Response"] --> B["Trim & Strip Markdown Code Fences"]
    B --> C{"JSON.parse()"}
    C -- "Success" --> F{"Is Array?"}
    C -- "Fail" --> D["Extract substring between first '[' and last ']'"]
    D --> E["Retry JSON.parse()"]
    E -- "Fail" --> ERR["Throw Parse Error"]
    E -- "Success" --> F
    F -- "No (Wrapper Object)" --> G["Extract first Array property"]
    G --> H{"Array.length === 8?"}
    F -- "Yes" --> H
    H -- "No" --> ERR2["Throw Count Validation Error"]
    H -- "Yes" --> OK["Return 8 Test Cases"]
```

---

## 🗄️ Database Schema

Based on the SQL queries in [`backend/server.js`](backend/server.js), the backend uses two PostgreSQL tables:

```mermaid
erDiagram
    PROBLEMS {
        integer problem_id PK
        text title
    }
    TESTCASE_GROUPS {
        serial id PK
        integer problem_id FK
        jsonb testcases
    }
    PROBLEMS ||--o{ TESTCASE_GROUPS : "stores up to 5 cached groups"
```

---

## 🎯 The 8 Test Case Categories

Each generation instructs Gemini to stay strictly within LeetCode's input constraints, preserve parameter relationships, include **every** required input parameter on its own line, cap array/string sizes at **100 items** (to prevent JSON truncation), and maximize diversity across:

| # | Category | Purpose |
|---|---|---|
| 1 | **Minimum / Small Edge Case** | Single elements, zeros, minimum allowed lengths |
| 2 | **Boundary Value Case** | Values near minimum or maximum constraints |
| 3 | **Maximum Constraint Case** | Inputs scaled up near limits (capped at 100 items) |
| 4 | **Worst-Case Performance Case** | Designed to stress inefficient algorithms (e.g., O(n²)) |
| 5 | **Duplicate / Repetition Case** | Repeated or identical values |
| 6 | **Ordering / Adversarial Case** | Sorted, reverse-sorted, or alternating patterns |
| 7 | **Complex / Interaction Case** | Cascading merges, overlapping intervals, chain reactions |
| 8 | **Difficult Random Case** | High-variance input without an obvious simple pattern |

---

## 📁 Project Structure

```text
LeetCases/
├── backend/
│   ├── .env.example        # Template for required environment variables
│   ├── db.js               # Neon PostgreSQL connection pool (SSL enabled)
│   ├── gemini.js           # Gemini prompt, generation & resilient JSON cleaner
│   ├── server.js           # Express 5 API server (/health, /api/generate)
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── public/
│   │   ├── manifest.json   # Chrome Extension Manifest V3 configuration
│   │   ├── icon.png        # Extension icon (16/48/128)
│   │   ├── favicon.svg
│   │   └── icons.svg
│   ├── src/
│   │   ├── App.jsx         # Popup UI, LeetCode scraper, API call, Copy/Inject
│   │   ├── App.css         # LeetCode-inspired dark mode styles (400×550)
│   │   ├── main.jsx        # React entry point
│   │   └── assets/
│   ├── index.html
│   ├── vite.config.js
│   ├── eslint.config.js
│   ├── package.json
│   └── package-lock.json
├── prompt.txt              # Prompt iteration notes
├── prompt2.txt             # Prompt & bugfix iteration notes
├── .gitignore              # Excludes node_modules, dist, logs, and .env secrets
└── README.md
```

---

## 🔌 API Reference

### `GET /health`
Verifies that the backend server is running.

```json
{
  "status": "ok",
  "message": "LeetCases Backend is running sucessfully!"
}
```

### `POST /api/generate`
Fetches a cached test case group (if 5 or more exist for the problem) or generates a fresh group of 8 test cases via Gemini and stores it.

**Request Body**
```json
{
  "problemNumber": 56,
  "problemTitle": "Merge Intervals",
  "problemDescription": "Given an array of intervals where intervals[i] = [start_i, end_i], merge all overlapping intervals..."
}
```

**Success Response (`200 OK`)**
```json
{
  "source": "gemini",
  "testcases": [
    "[[1,3]]",
    "[[1,4],[4,5]]",
    "..."
  ]
}
```
> `source` is `"gemini"` when freshly generated and `"database"` when served from PostgreSQL.

**Error Responses**
- `400 Bad Request` — Missing `problemNumber` or `problemDescription`.
- `500 Internal Server Error` — Database query, Gemini API, or JSON parsing failure.

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** (v18+ recommended)
- **Google Chrome** (for loading the Manifest V3 extension)
- A **Neon PostgreSQL** database (or any PostgreSQL instance supporting SSL)
- A **Google Gemini API key**

### 1. Clone the repository

```bash
git clone https://github.com/VanshHala/leetcases.git
cd leetcases
```

### 2. Set up the PostgreSQL tables

Run the following SQL against your PostgreSQL database:

```sql
CREATE TABLE IF NOT EXISTS problems (
  problem_id INTEGER PRIMARY KEY,
  title TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS testcase_groups (
  id SERIAL PRIMARY KEY,
  problem_id INTEGER NOT NULL REFERENCES problems(problem_id) ON DELETE CASCADE,
  testcases JSONB NOT NULL
);
```

### 3. Configure & run the Backend

```bash
cd backend
npm install
cp .env.example .env
```

Fill in your credentials in `backend/.env`:

```env
PORT=3000
DATABASE_URL=postgresql://<username>:<password>@<host>/<database>?sslmode=require
GEMINI_API_KEY=your_gemini_api_key_here
```

Start the server:

```bash
npm start
# Server running on port http://localhost:3000
```

> Verify it's live by visiting `http://localhost:3000/health`.

### 4. Build & load the Chrome Extension

```bash
cd ../frontend
npm install
npm run build
```

1. Open Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select the `frontend/dist` folder.

### 5. Use it on LeetCode

1. Open any problem at `https://leetcode.com/problems/<slug>/`.
2. Open the **LeetCases** extension from your Chrome toolbar.
3. Click **Generate Test Cases**.
4. Open the **Testcase** tab inside LeetCode's bottom console.
5. Click **Inject** to populate the editor directly (or **Copy** to paste manually).

---

## 🔐 Environment Variables & Security

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `3000` | Port the Express backend listens on |
| `DATABASE_URL` | Yes | — | Neon / PostgreSQL connection URI (SSL required) |
| `GEMINI_API_KEY` | Yes | — | Google Gemini API key used by `@google/generative-ai` |

- Real `.env` files (`.env`, `.env.*`) are excluded via [`.gitignore`](.gitignore).
- Only [`backend/.env.example`](backend/.env.example) with placeholder values is tracked in Git.
- Never commit API keys, database connection strings, or tokens to version control.

---

## 🛠️ Tech Stack

- **Extension / Frontend:** React 19, Vite 8, Chrome Extension Manifest V3 (`activeTab`, `scripting`)
- **Backend:** Node.js (CommonJS), Express 5, CORS, dotenv
- **Database:** PostgreSQL (`pg`) hosted on Neon with SSL
- **AI:** `@google/generative-ai` (`gemini-3.5-flash`)
