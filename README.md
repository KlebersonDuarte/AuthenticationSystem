# Authentication System

[![CI](https://github.com/KlebersonDuarte/AutenticationSystem/actions/workflows/ci.yml/badge.svg)](https://github.com/KlebersonDuarte/AutenticationSystem/actions/workflows/ci.yml)

Full-stack authentication system built with React, TypeScript, Node.js, Express and MySQL.

Users register, **confirm their email address through a verification link**, log in, and access a protected dashboard. Sessions use JWTs stored in HTTP-only cookies.

## Features

- User registration with password hashing (bcrypt)
- **Email verification**: a link is emailed on sign-up, and login is blocked until it is confirmed
- Verification links expire after 24 hours, are stored hashed and can be re-requested
- Login with JWT in an HTTP-only cookie (1 hour)
- Protected dashboard and logout
- Docker setup (MySQL, API, frontend and a development mailbox)
- Automated tests, CI/CD and Docker image publishing

## How email verification works

```text
Register
   │  POST /register
   ▼
API creates the user (email_verified = false)
   │  generates a random token, stores only its SHA-256 hash (valid for 24h)
   ▼
Email with a link ──►  http://localhost:5173/verify-email?token=...
                                   │
                                   │  POST /verify-email { token }
                                   ▼
                          email_verified = true
                                   │
                                   ▼
                              Login works
```

- Trying to log in before verifying returns `403` with `code: "EMAIL_NOT_VERIFIED"`.
- The token is confirmed with a `POST` (not a `GET`), so email scanners that "click" links cannot consume it by accident. Opening the same link twice is harmless.
- `POST /resend-verification` sends a new link (previous links stop working). It has a 60 second cooldown and always answers the same way, so it cannot be used to discover which emails are registered.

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

cp .env.example .env     # then set the passwords and JWT_SECRET
docker compose up --build
```

| Service  | URL                    | Notes                                              |
| -------- | ---------------------- | -------------------------------------------------- |
| Frontend | http://localhost:5173  |                                                    |
| API      | http://localhost:3000  |                                                    |
| Mailpit  | http://localhost:8025  | Every email sent by the API shows up here          |

Register a user, open **Mailpit**, click the verification link, and sign in.

The database schema is applied automatically the first time the database volume is created. To reset everything, run `docker compose down -v`.

To send real emails, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` in `.env`.

### Option 2: Run locally

Prerequisites: Node.js 22+, npm and MySQL.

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
| `DB_PORT`      | MySQL port                                                       | `3306`                                  |
| `DB_USER`      | MySQL user                                                       | `root`                                  |
| `DB_PASSWORD`  | MySQL password                                                   |                                         |
| `DB_NAME`      | Database name                                                    | `AuthenticationSystem`                  |
| `SMTP_HOST`    | SMTP server. Empty = print links in the console (development)    | `smtp.example.com`                      |
| `SMTP_PORT`    | SMTP port (`465` enables TLS)                                    | `587`                                   |
| `SMTP_USER`    | SMTP username (optional)                                         |                                         |
| `SMTP_PASS`    | SMTP password (optional)                                         |                                         |
| `MAIL_FROM`    | Sender shown in the email                                        | `Auth <no-reply@yourdomain.com>`        |

### Docker Compose (`.env` in the project root)

See [`.env.example`](.env.example): `MYSQL_ROOT_PASSWORD`, `MYSQL_USER`, `MYSQL_PASSWORD`, `JWT_SECRET`, `FRONTEND_URL` and the optional `SMTP_*` / `MAIL_FROM` overrides.

## API

| Method | Route                  | Description                                          |
| ------ | ---------------------- | ---------------------------------------------------- |
| POST   | `/register`            | Creates a user and emails a verification link        |
| POST   | `/verify-email`        | Confirms the email with `{ "token": "..." }`         |
| POST   | `/resend-verification` | Sends a new link with `{ "email": "..." }`           |
| POST   | `/login`               | Logs in (requires a verified email)                  |
| GET    | `/dashboard`           | Returns the authenticated user's data                |
| POST   | `/logout`              | Ends the current session                             |
| GET    | `/health`              | Checks the API and the database connection           |

Frontend routes: `/`, `/register`, `/login`, `/dashboard`, `/verify-email`, `/resend-verification`.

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
│   ├── config/                   # database connection, schema and migrations
│   ├── controllers/              # user, email verification
│   ├── middleware/               # JWT authentication
│   ├── routes/
│   ├── services/                 # email sending and verification tokens
│   ├── tests/                    # integration tests
│   ├── Dockerfile
│   └── index.js
├── frontend/
│   ├── src/
│   │   ├── pages/                # home, login, register, dashboard,
│   │   │                         # verifyEmail, resendVerification
│   │   ├── services/api.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── Dockerfile
│   └── nginx.conf
├── scripts/smoke-test.sh         # end-to-end test of the Docker stack
├── docker-compose.yml
└── .env.example
```

## Security notes

- Passwords are hashed with bcrypt.
- JWTs live in an HTTP-only cookie, so JavaScript cannot read them.
- Verification tokens are 256 bits of randomness and only their hash is stored.
- Database queries are parameterized.
- Containers run as a non-root user (API) and the production build only installs production dependencies.

## Tests

```bash
cd backend
npm run lint
npm test          # integration tests: needs MySQL and the DB_* variables
```

The tests cover registration, the verification email, blocked login, invalid/expired/reused links, resending (cooldown and no user enumeration) and the login after verification.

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
