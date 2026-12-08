# PACS ILD's Summit 2026 — Registration

Registration form + password-protected admin dashboard (search, speciality filter, CSV export).
Node 22+ and Postgres. The `registrations` table is created automatically on first start.

## Environment

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | `postgres://user:pass@host:5432/db` |
| `ADMIN_PASSWORD` | yes in production | Server refuses to start without it when `NODE_ENV=production` |
| `PORT` | no | Default `3000` |

## Local development

```bash
docker run -d --name ild-pg -e POSTGRES_PASSWORD=devpass -e POSTGRES_DB=ild -p 54329:5432 postgres:17-alpine
npm install
DATABASE_URL=postgres://postgres:devpass@localhost:54329/ild npm start
```

- Form: http://localhost:3000
- Admin: http://localhost:3000/admin (dev password `pacs@2026` when `ADMIN_PASSWORD` is unset)

Tests (only insert rows, never delete): `TEST_DATABASE_URL=postgres://postgres:devpass@localhost:54329/ild npm test`

## Deploy on Coolify

1. **Database:** in the same project/environment, New Resource → Databases → **PostgreSQL**. Start it, then copy its **Postgres URL (internal)**.
   Enable **Scheduled Backups** on it (Backups tab).
2. **App:** New Resource → Public/Private Repository → `digitiohub/ild-summit`, branch `main`.
   Build Pack: **Dockerfile**. Ports Exposes: **3000**.
3. Environment Variables on the app:
   - `DATABASE_URL` = the internal Postgres URL from step 1
   - `ADMIN_PASSWORD` = a strong password
4. Set your domain and deploy. Coolify provides HTTPS.

The app and database must be in the same Coolify project/environment so the internal URL resolves.
