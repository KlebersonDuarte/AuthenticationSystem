# Authentication System - Frontend

Single-page app built with React, TypeScript, Vite, React Router and Tailwind CSS. It talks to the API in `../backend`.

> The main [README](../README.md) explains the whole project and how to run everything with Docker. This file is about the frontend itself.

## Quick start

```bash
cd frontend
npm install                   # first time only (node_modules is not versioned)
cp .env.example .env          # optional, see below
npm run dev                   # http://localhost:5173
```

Start the backend too, otherwise every request fails.

> Seeing red underlines on `import ... from "react"` in your editor? Dependencies are not installed yet. Run `npm install`, then restart the editor's TypeScript server (VS Code: `Ctrl+Shift+P` → "TypeScript: Restart TS Server").

| Script            | What it does                                        |
| ----------------- | --------------------------------------------------- |
| `npm run dev`     | Vite development server with hot reload             |
| `npm run build`   | Type-checks (`tsc -b`) and builds to `dist/`        |
| `npm run preview` | Serves the production build locally                 |
| `npm run lint`    | ESLint                                              |

## Configuration

| Variable       | Description                                | Default                 |
| -------------- | ------------------------------------------ | ----------------------- |
| `VITE_API_URL` | Address of the API, as seen by the browser | `http://localhost:3000` |

Vite embeds `VITE_*` variables **when it builds**. After changing the value, restart `npm run dev` (or rebuild the Docker image: Compose passes `API_URL` from the root `.env` as a build argument).

## Pages

| Route                  | Page                                | What it does                                                                         |
| ---------------------- | ----------------------------------- | ------------------------------------------------------------------------------------ |
| `/`                    | `pages/home`                        | Gate: with a valid session it goes to `/dashboard`, otherwise to `/login`            |
| `/register`            | `pages/register`                    | Sign-up form with a live password checklist, then goes to `/check-email`             |
| `/check-email`         | `pages/checkEmail`                  | "We sent you a link" screen with a resend button (60 s cooldown)                     |
| `/verify-email?token=` | `pages/verifyEmail`                 | Confirms the link. The first time it also signs the user in and goes to `/dashboard` |
| `/resend-verification` | `pages/resendVerification`          | Asks for an email and sends a new link                                               |
| `/forgot-password`     | `pages/forgotPassword`              | Asks for the email and sends a reset link (the answer never says if the account exists) |
| `/reset-password?token=` | `pages/resetPassword`             | New password + confirmation with the live checklist; then goes to `/login`           |
| `/login`               | `pages/login`                       | Sign-in form                                                                         |
| `/dashboard`           | `pages/dashboard`                   | Protected page, shows the user and a Sign Out button                                 |

## Folder guide

```text
src/
├── main.tsx              # entry point
├── App.tsx               # router: the table of routes above
├── index.css             # Tailwind import
├── env.d.ts              # types for VITE_API_URL
├── pages/                # one folder per screen (lowercase name, same-name .tsx)
├── components/           # reusable pieces (PasswordRequirements checklist)
├── services/api.ts       # every call to the backend lives here
└── utils/password.ts     # password rules (keep in sync with the backend)
```

## How it talks to the API

- All requests go through `src/services/api.ts`. Pages never call `fetch` directly.
- Requests use `credentials: "include"`, so the browser stores and sends the `HttpOnly` session cookie. The backend allows this origin through CORS (`FRONTEND_URL`).
- The token is never visible to JavaScript. The app only knows whether the session works by asking the API (`getDashboard`).
- Errors come back as `{ error: "..." }`; `api.ts` turns them into `Error` objects that the pages show.

## Styling

Tailwind utility classes directly in the JSX, using the same card style on every screen (`bg-gray-100` page, white rounded card, blue primary button).

## Production build

`npm run build` creates static files in `dist/`. The Docker image serves them with nginx (`nginx.conf`). The config falls back to `index.html` for unknown paths, which is what lets routes like `/verify-email` work when the page is reloaded.
