# Split Deployment & Credential Management Guide

Backend and Frontend have **separate environment files** so you can deploy them independently on different platforms (e.g., Backend on Render/Railway/Cloud Run/VPS + Managed PostgreSQL on Neon/Supabase/RDS, and Frontend on Vercel/Netlify/Cloudflare Pages).

---

## 1. Git Hygiene (Zero Credential Leaks)
- Root `.gitignore` blocks all `.env` / `.env.*` files (including `backend/.env` and `frontend/.env`), `*.pem`, `*.key`, `backend/data/`, `*.mv.db`, and `app.zip`.
- `backend/.dockerignore` blocks `backend/.env`, `target/`, and `data/` from being baked into Docker images.
- Only `backend/.env.example` and `frontend/.env.example` (templates with placeholders) are safe to push to GitHub.
- Verify before pushing:
  ```bash
  git check-ignore -v backend/.env frontend/.env backend/data
  git status
  ```

---

## 2. Backend Deployment (`backend/`)

### Environment Variables (`backend/.env` for local, Host Env UI for production)
Copy values into `backend/.env` manually for local runs, or enter them in your backend host's Environment Variables / Secrets dashboard:

| Variable | Purpose | Notes |
| --- | --- | --- |
| `SPRING_PROFILE` | `postgres` | Default active profile |
| `SERVER_PORT` | `8080` | `PORT` injected by Cloud PaaS is also honored automatically |
| `PG_URL` | JDBC Postgres URL | e.g. `jdbc:postgresql://ep-xxx.aws.neon.tech:5432/shutteringdb?sslmode=require` |
| `PG_USER` | Postgres username | Required |
| `PG_PASSWORD` | Postgres password | Required (app fails fast if missing) |
| `JWT_SECRET` | HMAC-SHA256 secret | Required, min 32 chars (`openssl rand -hex 32`) |
| `JWT_EXPIRATION_MS` | `86400000` | 24h token expiry |
| `ADMIN_EMAIL` | Platform Admin email | Used on first boot when no `ADMIN` exists in DB |
| `ADMIN_INITIAL_PASSWORD` | Initial Admin password | Change anytime in `/admin` |
| `CORS_ALLOWED_ORIGINS` | Allowed frontend URLs | e.g. `https://your-app.vercel.app,https://*.vercel.app` (no trailing slash needed) |
| `GST_API_PROVIDER` | GST lookup provider | `GSTINAPI` (recommended), `APPYFLOW`, `GSTINCHECK`, or `CUSTOM` |
| `GST_API_KEY` | Live GST API key | Set in host Env UI (never commit to GitHub); can also be saved in **Software Settings** |
| `GST_API_URL` | Custom GST API URL | Optional; only used when `GST_API_PROVIDER=CUSTOM` |

### Docker Build & Run (Render / Railway / Cloud Run / VPS)
Build image:
```bash
docker build -t shuttering-backend:latest ./backend
```
Run standalone container against managed PostgreSQL:
```bash
docker run -d -p 8080:8080 --env-file ./backend/.env --name shuttering-backend shuttering-backend:latest
```
Or run local Postgres + Backend together via Docker Compose:
```bash
docker compose --env-file ./backend/.env up --build -d
```
Check health endpoint:
```bash
GET https://your-backend-domain.com/api/health
```
Expected `200 OK`:
```json
{"status":"UP","service":"shutteringapp-backend","database":"UP","dbProduct":"PostgreSQL",...}
```

---

## 3. Frontend Deployment (`frontend/`)

### Environment Variable (`frontend/.env` for local, Vercel/Netlify Env UI for production)
| Variable | Purpose | Example |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Deployed backend URL (no trailing slash) | `https://shuttering-backend.onrender.com` |

> Leave `VITE_API_BASE_URL` blank locally during `npm run dev` to keep using Vite's `/api` proxy to `http://127.0.0.1:8080`.

### Deploy Steps (Vercel / Netlify / Cloudflare Pages)
1. Set Root Directory to `frontend`.
2. Add `VITE_API_BASE_URL=https://your-backend-domain.com` in your frontend host's Environment Variables.
3. Build command: `npm run build` | Output directory: `dist`.
4. SPA route rewrites are already included via `frontend/vercel.json` (Vercel) and `frontend/public/_redirects` (Netlify/Cloudflare/Render Static).
5. Ensure your deployed frontend URL (e.g. `https://your-frontend.vercel.app`) is listed in the backend's `CORS_ALLOWED_ORIGINS`.
