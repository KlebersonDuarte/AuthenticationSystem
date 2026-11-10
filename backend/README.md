# Authentication System - Backend

REST API built with Node.js 22 and Express. It handles registration, **email verification**, login with JWT in an HTTP-only cookie, and a protected route. Data lives in MySQL.

> The main [README](../README.md) explains the whole project and how to run everything with Docker. This file is about the API itself.

## Quick start

```bash
cd backend
npm install                   # first time only (node_modules is not versioned)
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
# fill in JWT_SECRET and the DB_* values
npm start                     # nodemon, restarts on every change
```

The database must exist first: `mysql -u root -p < config/database.sql`.

| Script          | What it does                                                    |
| --------------- | --------------------------------------------------------------- |
| `npm start`     | Runs `index.js` with nodemon (development)                      |
| `npm run lint`  | ESLint                                                          |
| `npm test`      | Integration tests (needs MySQL, see [Tests](#tests))            |

In production (Docker) the container runs `node index.js` directly.

## How a request travels

Every request goes through the same layers. Each folder has one job:

```text
HTTP request
   │
   ▼
index.js           CORS, JSON body, cookies, and the list of routes
   │
   ▼
routes/            maps URL + method to a controller
   │
   ▼
middleware/        runs before the controller: validateRegistration (password rules),
   │               verifyToken (checks the JWT cookie)
   ▼
controllers/       reads the request and writes the HTTP response
   │
   ▼
services/          business logic that is not about HTTP: tokens, emails, sessions
   │
   ▼
config/database.js  MySQL connection pool
```

Example: `POST /register`

1. `routes/cadastro.js` → `validateRegistration` rejects weak passwords with `400`.
2. `controllers/user.js` (`postUser`) hashes the password with bcrypt and inserts the user.
3. `services/verificationService.js` creates a random token, stores **only its SHA-256 hash**, and `services/emailService.js` emails the link.

Example: `POST /verify-email`

1. `controllers/emailVerification.js` asks `confirmToken` to check the token (valid, not expired, not used).
2. On the **first** success the user is marked as verified and `services/sessionService.js` opens a session cookie, exactly like `/login` does.
3. Opening the same link again answers "already verified" and never creates a session.

## Folder guide

| Folder / file             | Purpose                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `index.js`                | App setup and route list. Also exposes `GET /health`                                        |
| `config/database.js`      | MySQL pool (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)                      |
| `config/database.sql`     | Schema for fresh installs (idempotent)                                                      |
| `config/migrations/`      | SQL for databases created before a feature existed (`001_email_verification.sql`)           |
| `middleware/rateLimits.js` | Limits on failed logins and on sign-ups                                                    |
| `config/cookie.js`        | `COOKIE_SECURE` setting shared by login, logout and verification                            |
| `routes/`                 | One file per group of endpoints                                                             |
| `middleware/`             | `authentication.js` (create/verify JWT), `validateRegistration.js` (password rules)         |
| `controllers/`            | `user.js` (register, login, logout), `emailVerification.js` (verify, resend), `passwordReset.js` (forgot, reset) |
| `services/`               | `verificationService.js`, `passwordResetService.js`, `emailService.js`, `sessionService.js`, `passwordPolicy.js` |
| `tests/`                  | Integration tests                                                                           |

## Endpoints

| Method | Route                  | Auth | Body                          | Success                                  | Errors                                                     |
| ------ | ---------------------- | ---- | ----------------------------- | ---------------------------------------- | ---------------------------------------------------------- |
| POST   | `/register`            | no   | `name`, `email`, `password`   | `201`                                    | `400` weak password (`code: WEAK_PASSWORD`), `500`         |
| POST   | `/verify-email`        | no   | `token`                       | `200` (`loggedIn: true` the first time)  | `400` invalid or expired link                              |
| POST   | `/resend-verification` | no   | `email`                       | `200` (always the same answer)           | `400` missing email                                        |
| POST   | `/forgot-password`     | no   | `email`                       | `200` (always the same answer)           | `400` missing email                                        |
| POST   | `/reset-password`      | no   | `token`, `password`           | `200`                                    | `400` weak password (`WEAK_PASSWORD`), invalid link (`INVALID_RESET_LINK`) or expired link (`RESET_LINK_EXPIRED`) |
| POST   | `/login`               | no   | `email`, `password`           | `200` + `access_token` cookie            | `401` wrong credentials, `403` `EMAIL_NOT_VERIFIED`        |
| GET    | `/dashboard`           | yes  |                               | `200` with the user's data               | `401` no/invalid cookie                                    |
| POST   | `/logout`              | no   |                               | `200`, cookie cleared                    |                                                            |
| GET    | `/health`              | no   |                               | `200` `{ "status": "ok" }`               | `503` database unavailable                                 |

Example:

```bash
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Ana","email":"ana@example.com","password":"Senha@1234"}'
```

## Design decisions

- **Passwords** are hashed with bcrypt. New passwords must have 8 to 64 characters, a lowercase letter, an uppercase letter, a number and a special character (`services/passwordPolicy.js`). Login does not apply these rules, so older passwords keep working.
- **Rate limits** (`middleware/rateLimits.js`): failed logins are limited per account+address (5 in 15 min) and per address (20); sign-ups per address (10 per hour). Only failures count at login, a successful login clears the counter, and the answer is `429` with `Retry-After`. `/forgot-password` and `/resend-verification` also have a per-address limit (20 per hour), besides the per-account cooldown. Settings: `RATE_LIMIT_LOGIN_MAX`, `RATE_LIMIT_LOGIN_IP_MAX`, `RATE_LIMIT_REGISTER_MAX`, `RATE_LIMIT_EMAIL_MAX`, `TRUST_PROXY=true` behind a proxy.
- **Sessions** are JWTs (1 hour) in an `HttpOnly` cookie, so browser JavaScript cannot read them. `COOKIE_SECURE=false` removes the `Secure` flag for plain-HTTP setups.
- **Verification tokens**: 256 bits of randomness, valid for 24 hours, one active link per user, only the hash is stored.
- **Resend** has a 60 second cooldown and answers the same way whether or not the email exists, so it cannot be used to find out who is registered.
- **Login errors** are the same for "unknown email" and "wrong password" (`401`). The `403` for an unverified email only appears after the password is correct.
- **Password reset**: 256-bit token, valid for 1 hour, single use (the row is deleted inside a transaction, so two simultaneous requests cannot both win), one active link per user, 60 second cooldown. `POST /forgot-password` answers before doing the work and always with the same message, so it reveals nothing about which emails exist. Opening the link also marks the email as verified.
- **Startup check** (`config/ensureSchema.js`): creates the token tables if they are missing and stops with a clear message when the database is too old or empty.
- **Emails** use SMTP through nodemailer. With `SMTP_HOST` empty, the link is printed in the console (development only; refused when `NODE_ENV=production`).
- **Database queries** are always parameterized.

## Database

| Table                       | Purpose                                                                  |
| --------------------------- | ------------------------------------------------------------------------ |
| `users`                     | Accounts. `email_verified` is `false` until the link is confirmed        |
| `email_verification_tokens` | SHA-256 hash of each pending token, its expiration and creation date     |
| `password_reset_tokens`     | Same idea for "forgot password" links (valid for 1 hour)                  |

The `password_reset_tokens` table is created automatically when the API starts (see `config/ensureSchema.js`), so existing databases need no manual step for it. Already have a database from before email verification? Run `config/migrations/001_email_verification.sql` instead of recreating it. Existing users are marked as verified.

## Tests

The tests start the real server and talk to a real MySQL. They cover password rules (including the special character), the whole "forgot password" flow (hashed token, cooldown, replacement, expiry, single use, weak passwords), the verification email, blocked login, invalid/expired/reused links, the automatic sign-in (only on first use), resend (cooldown, no user enumeration) and the normal login.

They create the schema from `config/database.sql` and delete only their own `test-*@example.com` users.

```bash
# Bash
DB_USER=root DB_PASSWORD=your_password npm test

# PowerShell
$env:DB_USER="root"; $env:DB_PASSWORD="your_password"; npm test
```

No MySQL installed? Start a throwaway one with Docker and point the tests at it:

```bash
docker run --rm -d --name auth-test-db -p 3307:3306 -e MYSQL_ROOT_PASSWORD=test mysql:8.4
DB_PORT=3307 DB_USER=root DB_PASSWORD=test npm test
docker stop auth-test-db
```

(`DB_HOST`, `DB_PORT` and the other variables are also read from `backend/.env`; real environment variables win.)
