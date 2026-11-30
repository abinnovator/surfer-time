# Surfer Time

Surfer Time is a React, TypeScript, and Vite application with an Express API.
The frontend can run in labelled demo mode without credentials; authenticated
activity, Work Tokens, and Hack Club account linking require server setup.

## Local setup

1. Install Node.js 20.9 or newer, then run `npm install`.
2. Copy `.env.example` to `.env`.
3. Configure the environment variables described below.
4. Run `npm run dev`, then open `http://localhost:5173`.

The dev command starts the Vite frontend and API together. API requests are
proxied from Vite to `localhost:3001`.

### Clerk

Create a Clerk application and add its publishable key and server secret
to `CLERK_PUBLISHABLE_KEY` (or `VITE_CLERK_PUBLISHABLE_KEY`) and `CLERK_SECRET_KEY`. The
publishable key is exposed to the browser; never expose the secret key. Restart
the dev server after changing `.env`, because Vite reads its public key at startup.
Enable the sign-in
providers you want to offer (for example, Google and GitHub) in Clerk's
dashboard. With no publishable key, `/app` stays in clearly labelled demo mode.

### Neon

Set `DATABASE_URL` to the pooled connection string for your Neon database. On
startup, the API creates its tables and indexes if they do not exist. Keep this
connection string on the server; do not use a `VITE_` prefix.

### Hack Club OAuth

Create an OAuth application in Hack Club Auth and set
`HACKCLUB_CLIENT_ID`, `HACKCLUB_CLIENT_SECRET`, and
`HACKCLUB_REDIRECT_URI`. For local development, register this callback URL:

```text
http://localhost:5173/api/integrations/hackclub/callback
```

Hack Club is linked to an already signed-in Clerk account. OAuth state and PKCE
are validated, and the provider access token is discarded after retrieving the
account identity; it is not stored. Set `APP_URL` to the public frontend origin
for deployment.

## Work Tokens and heartbeats

Sign in, open **OAuth / Integrations**, and create a Work Token. Its secret is
displayed only once. The server stores its SHA-256 hash; revoke tokens from the
same page. Send heartbeats to `POST /api/heartbeats`:

```bash
curl -X POST http://localhost:5173/api/heartbeats \
  -H "Authorization: Bearer st_YOUR_WORK_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "heartbeatId": "e78ca881-57f5-4ae3-873b-13248ee5cc0b",
    "project": "Surfer Time",
    "activity": "hands_on",
    "startedAt": "2026-11-29T10:00:00.000Z",
    "endedAt": "2026-11-29T10:05:00.000Z",
    "durationSeconds": 300,
    "source": "vscode"
  }'
```

`heartbeatId` is a client-generated UUID and makes retries idempotent.
Supported activity values are `hands_on`, `ai_assisted`, `reviewing`, `testing`,
and `other`. A heartbeat can record at most 900 seconds, and timestamps must be
within the last seven days. The API rate-limits ingestion to 60 requests per
minute per client IP.

The signed-in dashboard reads `GET /api/dashboard`; Work Token management is
available at `GET` and `POST /api/work-tokens`, with revocation at
`DELETE /api/work-tokens/:id`. These account routes require a Clerk session.

## API reference

When the server is running, browse the interactive Swagger UI at
[`/api/docs`](http://localhost:5173/api/docs), or fetch the OpenAPI 3.1 JSON
from [`/api/openapi.json`](http://localhost:5173/api/openapi.json). The reference
documents request and response schemas, required credentials, and common error
responses. Clerk session routes require a Clerk JWT; heartbeat ingestion
requires a Work Token. Never paste production credentials into a shared
Swagger instance.

| Route | Authentication | Purpose |
| --- | --- | --- |
| `GET /api/health` | None | API health check |
| `POST /api/heartbeats` | Work Token | Record one activity interval |
| `GET /api/auth/me` | Clerk session | Return the current account ID |
| `GET /api/dashboard` | Clerk session | Account-wide totals and project list |
| `GET /api/projects/{project}` | Clerk session | Project totals, daily series, and recent heartbeats |
| `GET /api/work-tokens` | Clerk session | List active token metadata |
| `POST /api/work-tokens` | Clerk session | Create a one-time-display Work Token |
| `DELETE /api/work-tokens/{id}` | Clerk session | Revoke a Work Token |
| `GET /api/integrations/hackclub` | Clerk session | Check linked Hack Club identity |
| `GET /api/integrations/hackclub/connect` | Clerk session | Begin Hack Club OAuth linking |
| `DELETE /api/integrations/hackclub` | Clerk session | Remove the Hack Club link |

## Production

Set production environment variables, set `APP_URL` and the registered Hack
Club redirect URL to the deployed origin, then run:

```bash
npm run build
npm start
```

The Express server serves the built frontend and API from the same origin.
If the deployment sits behind exactly one trusted reverse proxy, set
`TRUST_PROXY=1` so the rate limiter can use the forwarded client IP.
