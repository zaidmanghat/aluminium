# Deploying AluWorks Manager (Frontend + Backend) on Vercel

## 1. Recommended Online PostgreSQL Database

| Option | Best For | Free Tier | Connection String Notes |
| :--- | :--- | :--- | :--- |
| **Neon Postgres** *(Recommended)* | Native Vercel integration, serverless-first | 0.5 GB storage, auto-suspend | Use the **Pooled connection** URL (`-pooler` hostname) with `?sslmode=require` |
| **Supabase Postgres** | Postgres + free file storage (logos/receipts) | 500 MB DB + 1 GB Storage | Use the **Transaction Pooler** (`port 6543`) URI |

---

## 2. Run Migrations & Seed on Your Cloud Database (One-Time Setup)
From your local machine (in `backend/`), set `DATABASE_URL` to your Neon/Supabase connection string and run:

```powershell
cd backend
$env:DATABASE_URL="postgresql://user:password@your-neon-host/neondb?sslmode=require"
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py seed_demo_data
```

---

## 3. Deploy Backend on Vercel
1. Go to **Vercel Dashboard → Add New Project** and import your GitHub repository.
2. Set **Root Directory** to `backend`.
3. Add these **Environment Variables**:
   - `SECRET_KEY` — a long random string
   - `DEBUG` = `False`
   - `DATABASE_URL` = your Neon/Supabase pooled PostgreSQL URI
   - `DB_SSL_REQUIRE` = `True`
   - `ALLOWED_HOSTS` = `.vercel.app`
   - `CORS_ALLOW_VERCEL_ORIGINS` = `True`
   - `CORS_ALLOWED_ORIGINS` = `https://<your-frontend-project>.vercel.app` (once frontend is deployed)
4. Click **Deploy**.
5. Verify by visiting:
   - `https://<your-backend-project>.vercel.app/api/v1/health/` → should return `{"status": "ok", "database": "connected"}`
   - `https://<your-backend-project>.vercel.app/api/v1/docs/` → Swagger UI

---

## 4. Deploy Frontend on Vercel
1. Go to **Vercel Dashboard → Add New Project** and import the same GitHub repository again.
2. Set **Root Directory** to `frontend`.
3. Framework Preset: **Vite** (auto-detected).
4. Add **Environment Variable**:
   - `VITE_API_BASE_URL` = `https://<your-backend-project>.vercel.app/api/v1`
5. Click **Deploy**.

> **Important Note on Media Uploads:** Vercel Serverless functions use a read-only ephemeral filesystem, so local `MEDIA_ROOT` uploads (company logos, expense receipts) will not persist across deployments. For persistent file uploads in production, connect **Cloudinary**, **Supabase Storage**, or **AWS S3** via `django-storages`.
