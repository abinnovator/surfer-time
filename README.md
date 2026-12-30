# Surfer Time

Surfer Time is a React, TypeScript, and Vite application with an Express API.
The frontend can run in labelled demo mode without credentials; authenticated
activity, Work Tokens, and provider account linking require server setup.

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

### Public profiles

Profiles are private unless a signed-in user explicitly enables **Make my
profile public** in Settings and saves their preferences. A public profile at
`/users/{clerk-user-id}` displays the account's display name, avatar, project
names and tracked durations, GitHub links, and language totals. Email addresses
and session details are never returned. To contribute language, editor, and
operating-system totals, editor clients can include the optional `language`,
`editor`, and `operatingSystem` fields in heartbeat payloads. Profiles also
show a UTC activity heatmap with daily tracked time for the most recent 365 days.
The language-stats SVG at `/api/users/{clerk-user-id}/badge.svg` can be embedded
in a README using the Markdown snippet on the public profile.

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

### GitHub account linking

Create a GitHub OAuth App and set `GITHUB_CLIENT_ID`,
`GITHUB_CLIENT_SECRET`, and `GITHUB_REDIRECT_URI`. Register
`http://localhost:5173/api/integrations/github/callback` for local development.
The user authorizes the `read:user` scope; Surfer Time stores the GitHub account
identity, not the OAuth access token. This account link is separate from linking
a project's local Git remote.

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
    "projectName": "surfer-time",
    "repositoryUrl": "git@github.com:example/surfer-time.git",
    "activity": "hands_on",
    "startedAt": "2026-11-29T10:00:00.000Z",
    "endedAt": "2026-11-29T10:05:00.000Z",
    "durationSeconds": 300,
    "source": "vscode"
  }'
```

`projectName` is the basename of the folder opened in the editor, not its full
filesystem path. `repositoryUrl` is optional and should be the local folder's
GitHub remote (`https://github.com/owner/repo` or `git@github.com:owner/repo.git`).
Surfer Time normalizes it to an HTTPS link and stores it with the user's project
record in Neon. Editor clients must read the Git remote locally and include it;
the API server does not inspect the user's filesystem. Omitting the remote on a
later heartbeat preserves the existing link.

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
| `GET /api/users/{id}/profile` | None | Fetch a profile that its owner made public |
| `POST /api/heartbeats` | Work Token | Record one activity interval |
| `GET /api/auth/me` | Clerk session | Return the current account ID |
| `GET /api/dashboard` | Clerk session | Account-wide totals and project list |
| `GET /api/projects/{projectName}` | Clerk session | Project totals, GitHub link, daily series, and recent heartbeats |
| `GET /api/work-tokens` | Clerk session | List active token metadata |
| `POST /api/work-tokens` | Clerk session | Create a one-time-display Work Token |
| `DELETE /api/work-tokens/{id}` | Clerk session | Revoke a Work Token |
| `GET /api/integrations/hackclub` | Clerk session | Check linked Hack Club identity |
| `GET /api/integrations/hackclub/connect` | Clerk session | Begin Hack Club OAuth linking |
| `DELETE /api/integrations/hackclub` | Clerk session | Remove the Hack Club link |
| `GET /api/integrations/github` | Clerk session | Check linked GitHub identity |
| `GET /api/integrations/github/connect` | Clerk session | Begin GitHub OAuth linking |
| `DELETE /api/integrations/github` | Clerk session | Remove the GitHub account link |

## Production

Set production environment variables, set `APP_URL` and the registered Hack
Club and GitHub redirect URLs to the deployed origin, then run:

```bash
npm run build
npm start
```

The Express server serves the built frontend and API from the same origin.
If the deployment sits behind exactly one trusted reverse proxy, set
`TRUST_PROXY=1` so the rate limiter can use the forwarded client IP.

### Vercel deployment

`vercel.json` configures the Vite build output and rewrites `/app` and public
profile deep links to the SPA entry point. The Vercel functions under `api/`
forward shallow and nested `/api/*` requests to the existing Express routes;
no backend routes or data behavior are changed. The repo must be deployed with
its root directory set to this project.

Set these Vercel **Production** environment variables before redeploying:

- `VITE_CLERK_PUBLISHABLE_KEY` (or `CLERK_PUBLISHABLE_KEY`)
- `CLERK_SECRET_KEY`
- `DATABASE_URL`
- `APP_URL=https://surfer-time.vercel.app`

For OAuth providers, also configure their client credentials and use the
deployed callback URLs
`https://surfer-time.vercel.app/api/integrations/github/callback` and
`https://surfer-time.vercel.app/api/integrations/hackclub/callback`.
Environment variables are not stored in this repository. A successful
deployment should serve `/app/settings` as the SPA and return JSON from
`/api/health`; authenticated API routes additionally require the Clerk and
database settings above.
