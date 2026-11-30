# Free live demo

A public demo of Wayfar for a portfolio, on free plans: **$0 a month**, no domain needed. This is not
the production setup (that's `deploy/README.md` on one server). The demo differs in three ways:

| | Production | Demo (`DEMO_MODE=true`) |
|---|---|---|
| Email | sent through Resend | none: sign-ups are confirmed straight away, invites give the owner a link to pass on, password reset says it needs email |
| Virus scan of uploads | ClamAV, required | none (a banner asks visitors not to add real documents) |
| Uploaded files | S3 bucket, backed up | the API server's own disk: **lost when it restarts** |
| Demo accounts | none | made afresh on every start (`backend/scripts/seed_demo.py`), so whatever visitors change is reset |

Render's free plan blocks outgoing email (SMTP), and ClamAV needs more memory than any free
plan gives, which is why the demo leaves them out.

## What runs where

```
browser ──▶ Vercel (website, Frankfurt) ──/api/*──▶ Render (API, Frankfurt) ──▶ Neon (Postgres, Frankfurt)
```

The browser only ever talks to the Vercel address. The website forwards `/api/*` to the API, so
the login cookie stays first-party and there is no CORS to set up.

## What you need

- the code on GitHub (the services deploy from it; a private repo works)
- accounts on [Neon](https://neon.com), [Render](https://render.com) and
  [Vercel](https://vercel.com): sign in to each with GitHub
- optional: a free [MapTiler](https://cloud.maptiler.com) key for maps and place search

The deploys use the `main` branch: merge the feature branches first (or pick the branch in each
service's settings).

## Steps (about 30 minutes, most of it waiting for builds)

### 1. Database: Neon

1. New project → name `wayfar`, Postgres 17, region **AWS Europe Central 1 (Frankfurt)**.
2. Dashboard → **Connect** → copy the connection string (`postgresql://…?sslmode=require`).
   The app picks the right driver itself.

### 2. API: Render

1. **New → Blueprint** → choose the repo. Render reads `render.yaml` and proposes `wayfar-api`.
2. It asks for the values marked `sync: false`:
   - `DATABASE_URL`: the Neon string
   - `FRONTEND_URL`: the website address you'll get in step 3. Enter
     `https://wayfar-demo.vercel.app` for now (use the name you'll give the Vercel project)
     and correct it later if it differs.
   - `MAPTILER_KEY`: your key, or leave it empty
3. **Apply**. The first build takes about 10 minutes. On every start the API updates the
   database, loads the visa rules and creates the demo accounts.
4. Check `https://wayfar-api.onrender.com/health` (the name Render shows) answers `{"status":"ok"}`.

### 3. Website: Vercel

1. **Add New → Project** → import the repo.
2. **Root Directory**: `frontend`. Vercel detects Next.js.
3. Environment variables:

   | Name | Value |
   |---|---|
   | `API_URL` | the Render address, e.g. `https://wayfar-api.onrender.com` (no slash at the end) |
   | `NEXT_PUBLIC_DEMO` | `1` |
   | `NEXT_PUBLIC_CONTACT_EMAIL` | the address the privacy policy and terms show for contact |
   | `MAPTILER_KEY` | the same key as on Render (optional) |

4. **Deploy**. If the address it gets isn't the one you entered as `FRONTEND_URL` on Render,
   change it there (Render → wayfar-api → Environment). Render then redeploys by itself.

These values are read when the site is built, so after changing one, redeploy (Deployments → ⋯ →
Redeploy).

### 4. Try it

- Open the site, then **Log in → Log in as the demo traveller** (Lena Weber; the other demo
  travellers follow her and share trips).
- Sign up with any email address: no code is needed.
- Create a trip with a companion, then copy the invite link from **Share**.

## Limits of the free plans

- **The API sleeps after 15 minutes without visits.** The next visit wakes it, and that takes about
  a minute (the banner says so). Render discourages pinging it to keep it awake.
- Render gives 750 free hours a month: enough for one service that is always on.
- Uploaded files, and the demo accounts' changes, are gone after each restart.
- Neon: 1 GB of storage, and the database sleeps after 5 minutes without queries (it wakes in
  under a second).
- Vercel's free (Hobby) plan is for non-commercial projects, which a portfolio demo is.

Plans change, so check each service's pricing page if something stops working.

## For a CV

- Link the Vercel address and the GitHub repo.
- Mention what the demo leaves out compared with production: email, virus scanning, backups and
  S3. `deploy/README.md` shows that full setup.
