# AluWorks Manager — Backend (Django REST Framework + PostgreSQL)

## Setup
1. Create a PostgreSQL database (e.g., `aluworks_db`).
2. Copy `.env.example` to `.env` and configure `API__KEY`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, and `SEED_*` credentials.
3. Create virtual environment and install dependencies:
   ```bash
   python -m venv venv
   venv\Scripts\activate  # Windows
   pip install -r requirements.txt
   ```
4. Apply migrations and seed initial demo data:
   ```bash
   python manage.py migrate
   python manage.py seed_demo_data
   ```
5. Run the development server:
   ```bash
   python manage.py runserver 0.0.0.0:8000
   ```

## API Documentation
- Swagger UI: `https://aluminium-ij8q.vercel.app//api/v1/docs/`
- ReDoc: `https://aluminium-ij8q.vercel.app//api/v1/redoc/`
- OpenAPI JSON Schema: `https://aluminium-ij8q.vercel.app//api/v1/schema/`

## Running Tests
```bash
python manage.py test --noinput --verbosity=2
```

## Production Deployment Notes
- Set `DEBUG=False`, a strong random `API__KEY`, and explicit `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`.
- Run `python manage.py collectstatic --noinput` (served via WhiteNoise or Nginx).
- Serve WSGI via Gunicorn/Waitress behind Nginx with HTTPS enabled and automated `pg_dump` backups.
