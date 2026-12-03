# MailSweep AI — Deployment & Production Verification Checklist

## 1. Verified & Fixed in Repository
- **Netlify API Proxy (`frontend/public/_redirects`)**:
  - Fixed `/api/*` rewrite from `https://mailsweep-backend-9kdk.onrender.com/:splat` (which stripped `/api/`) to `https://mailsweep-backend-9kdk.onrender.com/api/:splat 200`, and preserved `/* /index.html 200` for SPA routing.
- **Session Cookie Clearing (`backend/app/api/deps.py`)**:
  - Updated `clear_session_cookie` to pass `secure=settings.is_production` and `samesite="none" if settings.is_production else "lax"` so cross-site logout clears the cookie reliably.
- **Database Migration (`backend/alembic/versions/c2a9f4e1d0b2_add_analysis_job_counters.py`)**:
  - Added `messages_retrieved`, `messages_skipped`, and `messages_classified` columns to `analysis_jobs` with `server_default="0"`.
- **Thread-safe Gmail Client & Bounded Analysis (`backend/app/gmail/client.py`, `backend/app/analysis/pipeline.py`)**:
  - Replaced shared `httplib2` Discovery service with `threading.local()` per-thread services and chunked metadata fetching + bulk DB preloading.
- **CI Pipeline (`.github/workflows/ci.yml`)**:
  - Added `frontend` job (`npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`).

## 2. Requires Render Dashboard Configuration / Verification
1. **Run Alembic Migrations on Deploy / Pre-deploy**:
   - Ensure the Render web service runs `alembic upgrade head` against PostgreSQL before or on startup so `c2a9f4e1d0b2` is applied.
2. **Verify Backend Environment Variables**:
   - `ENVIRONMENT=production`
   - `SECRET_KEY` (>= 32 random chars)
   - `BASE_URL` (exact live Render backend URL, e.g. `https://mailsweep-backend-9kdk.onrender.com`)
   - `FRONTEND_ORIGINS=https://mailsweep-ai.netlify.app`
   - `DATABASE_URL` (Render PostgreSQL connection string)
   - `REDIS_URL` (Render Redis connection string)
   - `JOB_DISPATCH_MODE` (`celery` if a Celery worker service is running, or `inline` if running web-only without a paid worker)
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`
3. **Verify Worker Service (if `JOB_DISPATCH_MODE=celery`)**:
   - Ensure `mailsweep-worker` is running with the same `DATABASE_URL`, `REDIS_URL`, `SECRET_KEY`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET` as the web service.

## 3. Requires Netlify Dashboard Configuration / Verification
- Base directory: `frontend`
- Build command: `npm run build`
- Publish directory: `frontend/dist`
- If `VITE_API_BASE` is unset, requests go same-origin via `/api/*` in `frontend/public/_redirects` (recommended so cookies and CSRF Origin checks stay same-origin).

## 4. Requires Google Cloud Console Verification
- Authorized redirect URI must exactly match:
  `https://<your-live-render-backend-host>/api/auth/google/callback`
- Authorized JavaScript origins: `https://mailsweep-ai.netlify.app`
- OAuth consent screen scopes: `openid`, `email`, `profile`, `https://www.googleapis.com/auth/gmail.modify`.

## 5. End-to-End Manual Verification (Dedicated Test Gmail Account)
1. Visit `https://mailsweep-ai.netlify.app/` and click **Connect Gmail**.
2. Complete Google OAuth consent and verify redirect back to `/dashboard`.
3. Click **Run analysis** and confirm status transitions (`QUEUED` → `RUNNING` → `CLASSIFYING` → `GROUPING` → `BUILDING_RECOMMENDATIONS` → `COMPLETED`).
4. Open **Reports** (`/reports`), verify persisted counts, and download **CSV** and **PDF**.
5. Open **Recommendations** (`/recommendations`), select a test candidate, click **Create cleanup preview**, and verify the preview is created in `PENDING_APPROVAL` without modifying Gmail.
