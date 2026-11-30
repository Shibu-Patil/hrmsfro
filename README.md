# HRMS Frontend

React + Vite + TypeScript SPA for the multi-organization HRMS platform. The backend is a separate service on Render.

## Local development

```bash
npm install
cp .env.example .env.local      # optional; leave empty to use the Vite proxy
npm run dev                     # http://localhost:5175
npm run typecheck
npm run build
```

Without `VITE_API_URL`, the dev server proxies `/api` to `http://localhost:4100`.

## Deploy to Vercel

1. Import this repository into Vercel (framework: Vite).
2. Add an environment variable **before building**:

   ```env
   VITE_API_URL=https://hrmsbac.onrender.com/api/v1
   ```

   Add it as a **Config / Plaintext** variable (not Secret) — `VITE_` variables are public by design.

   Vite embeds this value at build time, so it must exist during the build, not only at runtime. If you add it after a deployment was built, create a new deployment by pushing a commit; redeploying a prebuilt deployment will not pick it up.
3. Build command: `npm run build`, output: `dist` (also set in `vercel.json`).
4. On the Render backend, add your Vercel URL to `CORS_ORIGINS` and set `APP_BASE_URL` to the same URL so emailed links point to the frontend.

`vercel.json` contains an SPA rewrite so routes like `/platform/organizations` and `/app/payroll` resolve to `index.html` on refresh.

## Tests

```bash
npm run test:ui          # full browser flow against a preview-mode backend
npm run test:ui:live     # browser flow against the deployed backend
```

Set `SUPER_ADMIN_PASSWORD` in the environment when running the tests; no credentials are stored in this repo.
