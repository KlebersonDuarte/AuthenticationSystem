# Authentication System

[![CI](https://github.com/KlebersonDuarte/AutenticationSystem/actions/workflows/ci.yml/badge.svg)](https://github.com/KlebersonDuarte/AutenticationSystem/actions/workflows/ci.yml)

Full-stack authentication system built with React, TypeScript, Node.js, Express and MySQL.

Users register, **confirm their email address through a verification link** (which also signs them in), and access a protected dashboard. Sessions use JWTs stored in HTTP-only cookies.

## Features

- User registration with password hashing (bcrypt) and **password rules** (8-64 characters, lowercase, uppercase, a number and a special character) with a live checklist
- **Email verification**: a link is emailed on sign-up and login is blocked until it is confirmed
- A **"check your email" screen** after sign-up, with a resend button
- Opening the verification link **signs the user in automatically**
- Verification links expire after 24 hours, are stored hashed and can be re-requested
- **Forgot password**: a reset link by email (valid for 1 hour, single use), with the same password rules for the new password
- Login with JWT in an HTTP-only cookie (1 hour)
- Protected dashboard and logout
- Docker setup (MySQL, API, frontend and a development mailbox)
- Automated tests, CI/CD and Docker image publishing

## How email verification works

```text
Register ──► /check-email  ("we sent a link to you@example.com", resend button)
   │  POST /register
   ▼
API creates the user (email_verified = false)
   │  generates a random token, stores only its SHA-256 hash (valid for 24h)
   ▼
Email with a link ──►  http://localhost:5173/verify-email?token=...
                                   │
                                   │  POST /verify-email { token }
                                   ▼
                  email_verified = true  +  session cookie
                                   │
                                   ▼
                              /dashboard
```

- Trying to log in before verifying returns `403` with `code: "EMAIL_NOT_VERIFIED"`.
- The **first** confirmation also signs the user in (it proves access to the inbox). Opening the same link again only answers "already verified": it never creates a session, so a forwarded or leaked link cannot be reused to log in.
- The token is confirmed with a `POST` (not a `GET`), so email scanners that "click" links cannot consume it by accident. Opening the same link twice is harmless.
- `POST /resend-verification` sends a new link (previous links stop working). It has a 60 second cooldown and always answers the same way, so it cannot be used to discover which emails are registered.

## How "forgot password" works

```text
/login ──► "Forgot your password?" ──► /forgot-password   (enter the email)
   │  POST /forgot-password                    always answers 200, whether or not the account exists
   ▼
Email with a link ──►  http://localhost:5173/reset-password?token=...   (valid for 1 hour)
                                   │
                                   │  POST /reset-password { token, password }
                                   ▼
                    new password saved ──► /login
```

- The answer of `POST /forgot-password` is the same for known and unknown emails, and it is sent **before** the email work is done, so neither the content nor the response time reveals which accounts exist.
- Limited to one email per minute per account. A new link replaces the previous one.
- The token is 256 bits of randomness, only its hash is stored, and it works **once**.
- The new password follows the same rules as a new account's password (checked before the token is consumed).
- Opening the link also proves the user owns the inbox, so an unverified email becomes verified.
- After a reset the user signs in again; the reset itself does not log anyone in.

## Tech stack

| Layer    | Technologies                                                           |
| -------- | ---------------------------------------------------------------------- |
| Frontend | React, TypeScript, Vite, React Router, Tailwind CSS                    |
| Backend  | Node.js 22, Express, JWT, bcrypt, cookie-parser, CORS, nodemailer      |
| Database | MySQL                                                                  |
| DevOps   | Docker, Docker Compose, nginx, Mailpit, GitHub Actions, GHCR           |

## Getting started

### Option 1: Docker (recommended)

Requires [Docker](https://docs.docker.com/get-docker/) with Compose.

```bash
git clone https://github.com/KlebersonDuarte/AutenticationSystem.git
cd AutenticationSystem

cp .env.example .env     # PowerShell: Copy-Item .env.example .env
# open .env and fill in MYSQL_ROOT_PASSWORD, MYSQL_PASSWORD and JWT_SECRET
docker compose up --build
```

`.env` (project root) is only for Docker. It is **not** the same file as `backend/.env`, which is used when you run without Docker. The MySQL inside Docker has its own, empty database.

| Service  | URL                    | Notes                                              |
| -------- | ---------------------- | -------------------------------------------------- |
| Frontend | http://localhost:5173  |                                                    |
| API      | http://localhost:3000  |                                                    |
| Mailpit  | http://localhost:8025  | Every email sent by the API shows up here          |

Register a user, open **Mailpit**, click the verification link, and sign in.

The database schema is applied automatically the first time the database volume is created. To reset everything, run `docker compose down -v`.

To send real emails, uncomment and fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` in `.env`.

### Which `.env` file do I need?

| File                | Used when                                                            |
| ------------------- | -------------------------------------------------------------------- |
| `.env` (root)       | Running with **Docker Compose** (the recommended way)                |
| `backend/.env`      | Running the API **without Docker** (`npm run dev`)                   |
| `frontend/.env`     | Running the frontend without Docker (only the API address)           |

If you only use Docker, the root `.env` is the only one you need. The tests do not need any `.env`: they read the database settings from environment variables and wait for the database to be ready.

### Option 2: Run locally

Prerequisites: Node.js 22+, npm and MySQL.

> **First time?** `node_modules` is not part of the repository, so run `npm install` inside **both** `backend/` and `frontend/` before starting them. Without it the editor shows red errors on every import and the apps will not start. (With Docker you can skip this: the images install everything themselves.)

**1. Create the database**

```bash
mysql -u root -p < backend/config/database.sql
```

> Already have a database from before email verification existed?
> Run `backend/config/migrations/001_email_verification.sql` instead.
> Existing users are marked as verified so they can keep logging in.

**2. Configure the backend**

```bash
cd backend
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

Fill in the values (see the table below). The `.env` file contains secrets and must not be committed.

**3. Install and start the backend**

```bash
npm install
npm start
```

**4. Install and start the frontend** (in another terminal)

```bash
cd frontend
cp .env.example .env      # optional: only needed if the API is not on http://localhost:3000
npm install
npm run dev
```

Open http://localhost:5173.

> **Development without an SMTP server:** leave `SMTP_HOST` empty. The verification link is printed in the backend console instead of being emailed. This fallback is disabled when `NODE_ENV=production`.

## Environment variables

### Backend (`backend/.env`)

| Variable       | Description                                                      | Example                                 |
| -------------- | ---------------------------------------------------------------- | --------------------------------------- |
| `PORT`         | Port the API listens on                                          | `3000`                                  |
| `FRONTEND_URL` | Allowed CORS origin and base of the verification links           | `http://localhost:5173`                 |
| `JWT_SECRET`   | Secret used to sign tokens (use a long random value)             | `change_me_to_a_long_random_string`     |
| `DB_HOST`      | MySQL host                                                       | `localhost`                             |
| `DB_PORT`      | MySQL port (set it when MySQL does not run on 3306)              | `3306`                                  |
| `DB_USER`      | MySQL user                                                       | `root`                                  |
| `DB_PASSWORD`  | MySQL password                                                   |                                         |
| `DB_NAME`      | Database name                                                    | `AuthenticationSystem`                  |
| `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | Lets mysql2 fetch MySQL's RSA key without TLS (only on a trusted network such as the compose network) | `false` |
| `COOKIE_SECURE`| `true` (default) makes the session cookie HTTPS-only. Use `false` only on plain HTTP outside localhost, or with Safari | `true` |
| `SMTP_HOST`    | SMTP server. Empty = print links in the console (development)    | `smtp.example.com`                      |
| `SMTP_PORT`    | SMTP port (`465` enables TLS)                                    | `587`                                   |
| `SMTP_USER`    | SMTP username (optional)                                         |                                         |
| `SMTP_PASS`    | SMTP password (optional)                                         |                                         |
| `MAIL_FROM`    | Sender shown in the email                                        | `Auth <no-reply@yourdomain.com>`        |

### Frontend (`frontend/.env`)

| Variable        | Description                                    | Default                 |
| --------------- | ---------------------------------------------- | ----------------------- |
| `VITE_API_URL`  | Address of the API, as seen by the browser     | `http://localhost:3000` |

> Vite embeds `VITE_*` variables when it builds the app. After changing it, restart `npm run dev` (or rebuild the Docker image).

### Docker Compose (`.env` in the project root)

| Variable              | Description                                                        | Required |
| --------------------- | ------------------------------------------------------------------ | -------- |
| `MYSQL_ROOT_PASSWORD` | Root password of the MySQL container (invent one, avoid `$`)       | yes      |
| `MYSQL_PASSWORD`      | Password of the `auth` database user used by the API               | yes      |
| `JWT_SECRET`          | Long random value that signs the tokens                            | yes      |
| `FRONTEND_URL`        | Address of the frontend in the browser                             | default `http://localhost:5173` |
| `API_URL`             | Address of the API in the browser (passed to the frontend build)   | default `http://localhost:3000` |
| `SMTP_*`, `MAIL_FROM` | Real email sending (Mailpit is used when empty)                    | no       |
| `COOKIE_SECURE`       | See the backend table above                                        | no       |

Generate a `JWT_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## API

| Method | Route                  | Description                                          |
| ------ | ---------------------- | ---------------------------------------------------- |
| POST   | `/register`            | Creates a user and emails a verification link (`400` + `WEAK_PASSWORD` if the password breaks the rules). An email that is already registered gets the same `201` answer and no email |
| POST   | `/verify-email`        | Confirms the email with `{ "token": "..." }`; the first time it also signs the user in (`loggedIn: true`) |
| POST   | `/resend-verification` | Sends a new link with `{ "email": "..." }`           |
| POST   | `/forgot-password`     | Emails a password reset link (always answers `200`)  |
| POST   | `/reset-password`      | Sets a new password with `{ "token": "...", "password": "..." }` |
| POST   | `/login`               | Logs in (requires a verified email)                  |
| GET    | `/dashboard`           | Returns the authenticated user's data                |
| POST   | `/logout`              | Ends the current session                             |
| GET    | `/health`              | Checks the API and the database connection           |

Frontend routes: `/`, `/register`, `/check-email`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`, `/login`, `/dashboard`.

### Password rules

Applied to **new accounts** (login never applies them, so older passwords keep working):

- 8 to 64 characters
- at least one lowercase letter, one uppercase letter and one number
- at least one special character (anything that is not a letter, a number or a space, such as `! @ # $ % & *`)

The rules live in `backend/services/passwordPolicy.js` and `frontend/src/utils/password.ts`. Keep both files in sync.

## Database

| Table                       | Purpose                                                              |
| --------------------------- | -------------------------------------------------------------------- |
| `users`                     | Accounts (`email_verified` is `false` until the link is confirmed)   |
| `email_verification_tokens` | SHA-256 hash of each pending token and its expiration date           |

The schema lives in [`backend/config/database.sql`](backend/config/database.sql).

## Project structure

```text
AutenticationSystem/
├── .github/
│   ├── workflows/
│   │   ├── ci.yml                # lint, tests, build, Docker smoke test
│   │   └── release.yml           # GitHub Release + images on GHCR
│   └── dependabot.yml
├── backend/
│   ├── config/                   # database connection, cookie setting, schema and migrations
│   ├── controllers/              # user, email verification
│   ├── middleware/               # JWT authentication, registration validation
│   ├── routes/
│   ├── services/                 # email, verification tokens, session, password policy
│   ├── tests/                    # integration tests
│   ├── Dockerfile
│   └── index.js
├── frontend/
│   ├── src/
│   │   ├── components/           # PasswordRequirements checklist
│   │   ├── pages/                # home, login, register, dashboard,
│   │   │                         # checkEmail, verifyEmail, resendVerification,
│   │   │                         # forgotPassword, resetPassword
│   │   ├── services/api.ts
│   │   ├── utils/password.ts     # password rules
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── Dockerfile
│   └── nginx.conf
├── scripts/smoke-test.sh         # end-to-end test of the Docker stack
├── docker-compose.yml
└── .env.example
```

## More documentation

- [`backend/README.md`](backend/README.md): how a request travels through the API, endpoints, design decisions and tests
- [`frontend/README.md`](frontend/README.md): pages, how the app talks to the API and configuration

## Security notes

- Passwords are hashed with bcrypt.
- JWTs live in an HTTP-only cookie, so JavaScript cannot read them.
- Verification tokens are 256 bits of randomness and only their hash is stored.
- Passwords must meet minimum strength rules when the account is created.
- The verification link signs the user in only once, so it cannot become a reusable login link.
- Reset links expire in 1 hour, work once, and the "forgot password" answer never reveals whether an email is registered.
- Database queries are parameterized.
- Containers run as a non-root user (API) and the production build only installs production dependencies.

## Upgrading an existing database

Nothing to do for the "forgot password" feature: when the API starts, it creates the token tables that are missing (`CREATE TABLE IF NOT EXISTS`, which never touches existing data). If your database is **older than email verification** (no `users.email_verified` column), the API stops with a clear message; run `backend/config/migrations/001_email_verification.sql` once. The migrations are in `backend/config/migrations/`.

New password rules (the special character) only apply to **new** passwords. Existing accounts keep logging in with the password they have.

## Limits on login and sign-up

| Route            | What is counted                                    | Default limit              | Key                 |
| ---------------- | -------------------------------------------------- | -------------------------- | ------------------- |
| `POST /login`    | **failed** logins (`401` and `403`)                | 5 per 15 minutes           | IP address + email  |
| `POST /login`    | failed logins, any email                           | 20 per 15 minutes          | IP address          |
| `POST /register` | **successful** sign-ups                            | 10 per hour                | IP address          |
| `POST /forgot-password` and `POST /resend-verification` | **every** request (they always answer `200`) | 20 per hour (shared) | IP address |

Over the limit the API answers `429` with `{ "error": "...", "code": "RATE_LIMITED", "retryAfterSeconds": 900 }` and a `Retry-After` header. A few details that matter:

- Only failures count at login, so normal use is never blocked, and a **successful login clears the counter** of that account.
- While an account is blocked, even the correct password is refused (that is how a guessing attack is stopped).
- The email is part of the key, so someone guessing one account from their own address cannot lock the real owner out from another address.
- The email is compared in lowercase, so changing the case does not bypass the limit.
- Invalid sign-ups (weak password, malformed body) do not use up the sign-up limit.
- Forgot password and resend verification are limited twice: 1 email per minute per account, and 20 requests per hour per address (so one address cannot use them to flood many inboxes).

The counters live in memory, so they restart with the API (`docker compose restart api` clears them) and are not shared between several instances. Behind a reverse proxy set `TRUST_PROXY=true`, otherwise every visitor looks like the proxy.

Optional settings: `RATE_LIMIT_LOGIN_MAX`, `RATE_LIMIT_LOGIN_IP_MAX`, `RATE_LIMIT_REGISTER_MAX`, `RATE_LIMIT_EMAIL_MAX` and `TRUST_PROXY`.

## Known limitations

- Sessions already open are **not** revoked when a password is reset: they stay valid until the JWT expires (1 hour). Revoking them needs a token version or a session table.
- Rate limits are kept in memory, per instance (see *Limits on login and sign-up*).

## Tests

```bash
cd backend
npm run lint
npm test          # integration tests: needs MySQL and the DB_* variables
```

The tests cover the password rules, registration, the verification email, blocked login, invalid/expired/reused links, the automatic sign-in (only on the first use), resending (cooldown and no user enumeration), duplicate sign-ups (same answer as a new one) and the normal login.

To run the end-to-end test of the whole Docker stack:

```bash
docker compose up -d --build --wait
bash scripts/smoke-test.sh
```

## CI/CD

| Workflow                                       | Trigger            | What it does                                                                                                   |
| ---------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------- |
| [`ci.yml`](.github/workflows/ci.yml)           | push, pull request | Backend lint + tests + full API flow against MySQL, frontend lint + build, Docker build and e2e smoke test      |
| [`release.yml`](.github/workflows/release.yml) | tag `v*`           | Runs CI, publishes the backend and frontend images to GitHub Container Registry and creates a GitHub Release    |

To publish a release:

```bash
git tag v1.0.0
git push origin v1.0.0
```

Dependabot keeps npm packages, Dockerfiles and GitHub Actions up to date.

## Status

Created to practice full-stack development, authentication, email flows, REST APIs, Docker and CI/CD.
