# Authentication System - Frontend

React + TypeScript + Vite interface. See the [main README](../README.md) for the full project documentation.

```bash
cp .env.example .env     # optional: VITE_API_URL (default http://localhost:3000)
npm install
npm run dev              # http://localhost:5173
```

| Script            | Description                  |
| ----------------- | ---------------------------- |
| `npm run dev`     | Development server           |
| `npm run build`   | Type-check and production build |
| `npm run lint`    | ESLint                       |
| `npm run preview` | Preview the production build |

The API address comes from `VITE_API_URL` (read in `src/services/api.ts`).
