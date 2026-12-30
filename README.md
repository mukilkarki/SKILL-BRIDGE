# SKILL BRIDGE

**Discover Your Skills. Bridge Your Gaps. Build Your Future.**

SKILL BRIDGE is a full-stack AI-powered Personalized Learning Path Generator for college students. It combines a structured engineering career knowledge base, self-assessment engine, transparent skill-gap calculations, prerequisite-aware roadmap generation, Retrieval-Augmented Generation (RAG) over verified documentation, practical project recommendations, and persistent progress tracking.

---

## Core Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide icons, responsive SPA navigation across 16 public & authenticated pages.
- **Backend**: Express + TypeScript REST API (`server.ts`, `src/server/app.ts`) with Zod input validation, `scrypt` password hashing, server-verified opaque Bearer session tokens, per-user ownership enforcement, and rate limiting on AI/RAG routes.
- **Database**:
  - **Local / Zero-Config Persistence**: SQLite via `better-sqlite3` (`data/nexora.db`) with all 14 relational tables, foreign keys, constraints, and indexes enabled immediately.
  - **Production PostgreSQL / Supabase Migration**: Complete `supabase/migrations/001_nexora_schema.sql` with `pgvector` (`vector(768)`) and Row Level Security (`RLS`) policies ready for Supabase deployment.
- **AI & RAG**:
  - Server-side `@google/genai` (`gemini-4-hydrogen` for structured Zod-validated JSON explanations, `gemini-embedding-2` for vector embeddings).
  - Strict grounding rules: AI never modifies skill requirements, assessment scores, or fabricates URLs/citations.
  - Transparent rule-based & keyword fallback whenever `GEMINI_API_KEY` is unconfigured or unavailable.

---

## Career Tracks Included (Extensible Data Model)

1. **Full-stack Developer** (12 structured skills + prerequisite graph + 4 projects)
2. **AI/ML Engineer** (11 structured skills + prerequisite graph + 4 projects)
3. **Embedded Systems Engineer** (11 structured skills + prerequisite graph + 4 projects)

Adding a new career requires inserting records into `careers`, `skills`, `career_skills`, `skill_prerequisites`, `learning_resources`, and `projects` without rewriting application code.

---

## Local Setup & Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values (never commit `.env`):
```bash
cp .env.example .env
```

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional (for AI & embeddings) | Server-side Gemini API key. If omitted, SKILL BRIDGE runs cleanly in transparent rule-based + keyword fallback mode. |
| `PORT` | Optional | Server port (default `3000`). |
| `NEXORA_DB_PATH` | Optional | Path to local SQLite DB file (default `./data/nexora.db`). |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Optional | Used when deploying the PostgreSQL + pgvector migration in `supabase/migrations/001_nexora_schema.sql`. |

### 3. Run Locally
```bash
npm run dev
```
The database tables and curated career/resource/project catalog are seeded automatically on first boot. Open `http://localhost:3000`.

### 4. Type Check, Build & Tests
```bash
npm run lint    # TypeScript strict check
npm test        # Run automated integration & engine test suite
npm run build   # Production frontend bundle
```

---

## Supabase PostgreSQL + pgvector Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and execute `supabase/migrations/001_nexora_schema.sql`.
3. Verify that `pgvector`, all 14 tables, indexes, and per-user Row Level Security policies are active.

---

## GitHub & Free Hosting Deployment

1. Push this repository to GitHub (`.gitignore` excludes `node_modules/`, `dist/`, `.env*`, and `data/`).
2. **Deploy on Render / Railway / Fly.io (Free Tier Node.js Web Service)**:
   - Connect your GitHub repository.
   - Build Command: `npm install && npm run build`
   - Start Command: `NODE_ENV=production npx tsx server.ts`
   - Add `GEMINI_API_KEY` in the platform's Environment / Secrets settings.
   - Attach a persistent disk mounted at `/app/data` (or point to Supabase PostgreSQL).

---

## Known Limitations

- **Self-Assessment Scope**: Skill ratings (`0–3`) are self-reported by students for study planning and are not proctored certifications.
- **Session Storage**: Client session tokens are kept strictly in memory (never in `localStorage`) for iframe & XSS safety; refreshing the browser tab prompts a quick sign-in.
- **Embeddings on Offline Mode**: When `GEMINI_API_KEY` is unset, RAG retrieval automatically switches to deterministic keyword/topic scoring and surfaces its fallback method clearly in the UI.
