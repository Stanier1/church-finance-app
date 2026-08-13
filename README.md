# Church Finance Dashboard

A dashboard for tracking church finances across multiple accounts (e.g. Partners Account, Church Membership Account, Building Fund, etc.). Add or remove accounts at any time, record income and expenses with categories, edit or delete past entries, and generate printable reports for any date range.

**Multi-device, multi-admin, real database.** Data lives in a [Turso](https://turso.tech) (SQLite/libSQL) database, not in the browser — so every admin logs in with their own email and password, from any device, and sees the same live data. The app polls for updates every 20 seconds and also refreshes whenever the tab regains focus, so changes made by one admin show up for everyone else without needing to refresh manually.

## What's in this folder

```
church-finance-app/
├── public/
│   └── index.html         ← the entire frontend (HTML/CSS/JS, single file)
├── routes/
│   ├── auth.js             ← login / logout / "who am I"
│   ├── users.js             ← admin account management
│   ├── accounts.js          ← church accounts (name, logo, opening balance, members)
│   ├── transactions.js      ← income/expense entries
│   └── categories.js        ← custom categories admins have typed in
├── server.js               ← Express app: wires up routes, serves public/, boots the DB
├── db.js                   ← Turso/libSQL client + table schema
├── auth.js                 ← password hashing + JWT session cookies
├── package.json
├── render.yaml              ← Render Blueprint (one-click deploy config)
├── .env.example             ← copy to .env for local dev
├── .gitignore
└── README.md                ← this file
```

## How the data model works

- **Accounts** — each has a name, optional logo, opening balance/date, and a list of department members. Deleting an account deletes its transactions too (you're warned first).
- **Transactions** — income or expense entries tied to an account, with a date, category, description, and amount. Each one records who created it (`createdByName`), which shows up in the ledger.
- **Custom categories** — if an admin types a category that isn't in the built-in preset list, it's saved so it shows up as an option for everyone from then on.
- **Admins** — individual login accounts (name, email, password). There's no public sign-up; new admins are only added by someone who's already logged in, from the **Admins** tab. The very first admin is created automatically from environment variables (see below).

## Running it locally in VS Code

**Prerequisites:** [Node.js](https://nodejs.org) 18 or newer (includes npm). Check with `node -v`.

1. Unzip this folder and open it in VS Code (`File → Open Folder…`).
2. Open a terminal in VS Code (`` Ctrl+` `` / `` Cmd+` ``).
3. Copy the environment template and fill in an admin login:
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` to whatever you want your first login to be. You can leave `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` blank for now — see the note below.
4. Install dependencies:
   ```bash
   npm install
   ```
5. Start the server:
   ```bash
   npm start
   ```
   You'll see something like:
   ```
   [db] TURSO_DATABASE_URL not set — using a local SQLite file (local.db) for development.
   [setup] Created first admin account: admin@example.org
   Church Finance Dashboard running at http://localhost:3000
   ```
6. Open `http://localhost:3000` and log in with the admin email/password you set in `.env`.
7. Press `Ctrl+C` in the terminal to stop the server.

**About the local database fallback:** if `TURSO_DATABASE_URL` isn't set, the app automatically uses a local SQLite file (`local.db`, created next to `server.js`) so you can develop and test with zero setup and no Turso account. This file is already in `.gitignore` — it's just for your machine. When you're ready to deploy (or want real multi-device syncing instead of a single local file), set up Turso as described next.

## Setting up Turso (for real multi-device use / Render deployment)

1. Create a free account at [turso.tech](https://turso.tech) and install their CLI, or just use the web dashboard.
2. Create a new database (e.g. `church-finance`).
3. Get its connection URL and an auth token:
   - **CLI:** `turso db show church-finance --url` and `turso db tokens create church-finance`
   - **Dashboard:** the database page shows the URL and lets you generate a token.
4. Put those two values into `.env` (for local use) or into your Render environment variables (for deployment):
   ```
   TURSO_DATABASE_URL=libsql://church-finance-yourname.turso.io
   TURSO_AUTH_TOKEN=eyJ...
   ```
5. Restart the server (`npm start`). It creates all the necessary tables automatically on first connection — no manual migration step needed.

Turso's free tier (100 databases, 5GB storage, 500M row reads/month, 10M row writes/month, no expiration as of writing) is comfortably enough for an app like this. Double-check current limits at [turso.tech/pricing](https://turso.tech/pricing) since pricing pages change.

## Deploying to Render

### Option A — One-click via the Blueprint file (`render.yaml`)

1. Push this folder to a GitHub (or GitLab) repository.
2. In the [Render Dashboard](https://dashboard.render.com), click **New → Blueprint** and connect the repository.
3. Render detects `render.yaml` and pre-fills most settings. `JWT_SECRET` is auto-generated for you. You'll be prompted to fill in the values marked `sync: false`:
   - `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` (from the Turso setup above)
   - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (your first login — change the password after logging in for the first time by creating a new admin and removing this one, since there's currently no in-app "change password" feature)
4. Click **Apply** / **Create**. Render installs dependencies, connects to Turso, and creates the first admin automatically on first boot.

### Option B — Manual Web Service setup

1. Push this folder to a GitHub (or GitLab) repository.
2. In the Render Dashboard, click **New → Web Service**, connect the repository.
3. Fill in:
   - **Environment:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free (or any paid tier)
4. Under **Environment Variables**, add: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `JWT_SECRET` (any long random string), `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `NODE_ENV=production`.
5. Click **Create Web Service**. You'll get a live URL like `https://church-finance-dashboard.onrender.com` that every admin can log into from their own device.

### A note on the free Render web service tier

Render's free web services spin down after 15 minutes of inactivity and take about a minute to wake back up on the next visit — you'll just see a brief loading delay, nothing breaks. This is separate from the database: since data lives in Turso (not on the Render instance itself), spin-down/spin-up has no effect on your data.

## Managing admins and accounts day to day

- **Admins tab:** add a new admin (name, email, temporary password) or remove one. You can't remove the only remaining admin. Deleted admins are logged out immediately, even if they had an active session.
- **Accounts tab:** add, edit, or delete church accounts — name, logo image, opening balance/date, and department members.
- **Ledger / Dashboard:** every income or expense entry shows who added it, so there's accountability across multiple admins.

## Security notes

- Passwords are hashed with bcrypt before storage — never stored in plain text.
- Sessions use httpOnly, signed JWT cookies (not readable by page JavaScript), valid for 30 days or until logout.
- There's no public sign-up route. The only way in is: (a) the bootstrap admin created from env vars on first boot, or (b) an existing admin adding you from the Admins tab.
- All data lives in Turso; if you ever need to rotate the admin bootstrap credentials, just change `ADMIN_EMAIL`/`ADMIN_PASSWORD` in your env — they only take effect if the `users` table is still empty, so they won't overwrite anything once admins exist.

## Updating the app later

- Frontend: `public/index.html` (HTML, CSS, and JS all in one file, intentionally, so it's easy to review as a whole).
- Backend: `server.js` wires things together; the actual logic per feature lives in `routes/*.js`.
- Database schema: `db.js` — add new `CREATE TABLE IF NOT EXISTS` statements there if you extend the data model; existing tables are left alone.
- After pushing changes to your Git repository, Render redeploys automatically (via `autoDeploy: true` in `render.yaml`, or automatic deploys enabled on the service).

## Troubleshooting

- **`npm start` fails with "command not found: node"** — install Node.js from nodejs.org and restart your terminal/VS Code.
- **"No admin accounts exist yet..." keeps printing** — set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (or Render env vars) and restart the server.
- **Port 3000 already in use** — set a different port: `PORT=4000 npm start` (Mac/Linux) or `set PORT=4000 && npm start` (Windows).
- **Login works locally but not after deploying** — double-check `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` are set correctly on Render; without them the deployed app would otherwise fall back to a local SQLite file that resets on every deploy.
- **"This account no longer exists" after logging in** — another admin removed that login; ask an existing admin to re-add you from the Admins tab.
- **Render build fails** — check the build logs; usually a Node version mismatch (this app needs Node ≥ 18, already set via the `engines` field) or a missing environment variable.
