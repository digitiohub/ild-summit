# PACS ILD's Summit 2026 — Registration

No dependencies. Needs Node 22.13+ (uses built-in `node:sqlite`).

```bash
ADMIN_PASSWORD='choose-a-strong-one' npm start
```

- Form: http://localhost:3000
- Admin: http://localhost:3000/admin (password only, then view/search/filter entries, Export CSV)

Entries are saved in `registrations.db` (SQLite) next to `server.js`; set `DB_FILE` to move it, `PORT` to change the port.
The default password `pacs@2026` is for local use only — always set `ADMIN_PASSWORD` in production, and serve over HTTPS.

`npm test` runs the self-check.

## Deploy on Coolify

1. New Resource → Public/Private Repository → `digitiohub/ild-summit`, branch `main`.
2. Build Pack: **Dockerfile**. Ports Exposes: **3000**.
3. Environment Variables: `ADMIN_PASSWORD` = a strong password (the container refuses to start without it).
4. Persistent Storage → add a **Volume** with destination path **`/data`**. Without it, all registrations are wiped on every redeploy.
5. Set your domain, deploy. Coolify provides HTTPS.

Back up `/data/registrations.db` (or use Export CSV in the admin) before the event ends.
