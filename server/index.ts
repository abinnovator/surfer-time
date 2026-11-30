import "dotenv/config"
import { createHash, randomBytes, randomUUID } from "node:crypto"
import path from "node:path"
import { clerkMiddleware, getAuth } from "@clerk/express"
import { Router, type Request, type Response } from "express"
import express from "express"
import { rateLimit } from "express-rate-limit"
import helmet from "helmet"
import swaggerUi from "swagger-ui-express"
import { z } from "zod"
import { ensureSchema, query } from "./db.js"
import { openApiSpec } from "./openapi.js"

const port = Number(process.env.PORT ?? 3001)
const appUrl = process.env.APP_URL ?? "http://localhost:5173"
const hackClubIssuer = "https://auth.hackclub.com"
const activityTypes = ["hands_on", "ai_assisted", "reviewing", "testing", "other"] as const
const heartbeatSchema = z.object({
  heartbeatId: z.string().uuid(),
  project: z.string().trim().min(1).max(120),
  activity: z.enum(activityTypes),
  startedAt: z.string().datetime({ offset: true }),
  endedAt: z.string().datetime({ offset: true }),
  durationSeconds: z.number().int().min(1).max(900),
  source: z.string().trim().max(80).optional(),
})
const tokenNameSchema = z.object({
  name: z.string().trim().min(1).max(80),
})

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex")
}

function configured(response: Response, required: string[]) {
  const missing = required.filter((key) => !process.env[key])
  if (!missing.length) return true
  response.status(503).json({
    error: "This feature is not configured on the server.",
    missing,
  })
  return false
}

function requireClerkUser(request: Request, response: Response) {
  if (!configured(response, ["CLERK_SECRET_KEY"])) return null
  const auth = getAuth(request)
  if (!auth.userId) {
    response.status(401).json({ error: "Sign in is required." })
    return null
  }
  return auth.userId
}

async function consumeHackClubState(state: string) {
  const [record] = await query<{
    user_id: string
    code_verifier: string
  }>(
    `DELETE FROM oauth_states
     WHERE state_hash = $1 AND expires_at > now()
     RETURNING user_id, code_verifier`,
    [hash(state)],
  )
  return record
}

async function hackClubProfile(accessToken: string) {
  const response = await fetch(`${hackClubIssuer}/oauth/userinfo`, {
    headers: { authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) {
    throw new Error(`Hack Club userinfo returned ${response.status}`)
  }
  return z.object({
    sub: z.string().min(1),
    email: z.string().email().optional(),
    name: z.string().max(200).optional(),
  }).parse(await response.json())
}

const app = express()
app.disable("x-powered-by")
app.set("trust proxy", process.env.TRUST_PROXY === "1")
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://*.clerk.accounts.dev", "https://*.clerk.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "data:", "https://fonts.gstatic.com", "https://*.clerk.accounts.dev", "https://*.clerk.com"],
        imgSrc: ["'self'", "data:", "blob:", "https://*.clerk.accounts.dev", "https://*.clerk.com"],
        connectSrc: ["'self'", "https://*.clerk.accounts.dev", "https://*.clerk.com", "https://api.clerk.com"],
        frameSrc: ["https://*.clerk.accounts.dev", "https://*.clerk.com"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
)
app.use(express.json({ limit: "16kb" }))

const publicApi = Router()
publicApi.get("/openapi.json", (_request, response) => {
  response.json(openApiSpec)
})

const heartbeatLimit = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
})

publicApi.get("/health", (_request, response) => {
  response.json({ status: "ok" })
})

publicApi.post("/heartbeats", heartbeatLimit, async (request, response) => {
  if (!configured(response, ["DATABASE_URL"])) return
  const bearer = request.get("authorization")?.match(/^Bearer (st_[A-Za-z0-9_-]+)$/)?.[1]
  if (!bearer) {
    response.status(401).json({ error: "A Work Token bearer credential is required." })
    return
  }

  const body = heartbeatSchema.safeParse(request.body)
  if (!body.success) {
    response.status(400).json({ error: "Invalid heartbeat payload.", issues: body.error.issues })
    return
  }

  const { startedAt, endedAt, durationSeconds } = body.data
  const start = Date.parse(startedAt)
  const end = Date.parse(endedAt)
  const now = Date.now()
  if (
    end < start ||
    Math.abs(end - start - durationSeconds * 1000) > 60_000 ||
    end > now + 60_000 ||
    start < now - 7 * 24 * 60 * 60 * 1000
  ) {
    response.status(400).json({ error: "Heartbeat times are outside the allowed range." })
    return
  }

  const [token] = await query<{ id: string; user_id: string }>(
    `UPDATE work_tokens SET last_used_at = now()
     WHERE token_hash = $1 AND revoked_at IS NULL
     RETURNING id, user_id`,
    [hash(bearer)],
  )
  if (!token) {
    response.status(401).json({ error: "Work Token is invalid or revoked." })
    return
  }

  const [inserted] = await query<{ id: string }>(
    `INSERT INTO heartbeats
      (id, user_id, heartbeat_id, project, activity, started_at, ended_at, duration_seconds, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (user_id, heartbeat_id) DO NOTHING
     RETURNING id`,
    [
      randomUUID(),
      token.user_id,
      body.data.heartbeatId,
      body.data.project,
      body.data.activity,
      startedAt,
      endedAt,
      durationSeconds,
      body.data.source ?? null,
    ],
  )

  response.status(inserted ? 201 : 200).json({
    accepted: Boolean(inserted),
    duplicate: !inserted,
    id: inserted?.id,
  })
})

app.use("/api", publicApi)
app.use(
  "/api/docs",
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec, {
    customSiteTitle: "Surfer Time API",
    swaggerOptions: {
      persistAuthorization: false,
      displayRequestDuration: true,
      filter: true,
    },
  }),
)

const privateApi = Router()
if (process.env.CLERK_SECRET_KEY) {
  privateApi.use(clerkMiddleware())
}

privateApi.get("/auth/me", (request, response) => {
  const userId = requireClerkUser(request, response)
  if (userId) response.json({ userId })
})

privateApi.get("/dashboard", async (request, response) => {
  const userId = requireClerkUser(request, response)
  if (!userId || !configured(response, ["DATABASE_URL"])) return

  const [totals] = await query<{ total_seconds: number; heartbeat_count: number }>(
    `SELECT COALESCE(SUM(duration_seconds), 0)::int AS total_seconds,
       COUNT(*)::int AS heartbeat_count
     FROM heartbeats WHERE user_id = $1`,
    [userId],
  )
  const projects = await query<{
    project: string
    total_seconds: number
    last_active: string
  }>(
    `SELECT project, SUM(duration_seconds)::int AS total_seconds,
       MAX(ended_at)::text AS last_active
     FROM heartbeats WHERE user_id = $1
     GROUP BY project ORDER BY last_active DESC`,
    [userId],
  )
  const activityTotals = await query<{ activity: string; seconds: number }>(
    `SELECT activity, SUM(duration_seconds)::int AS seconds
     FROM heartbeats WHERE user_id = $1
     GROUP BY activity ORDER BY seconds DESC`,
    [userId],
  )
  response.setHeader("Cache-Control", "no-store")
  response.json({
    totalSeconds: totals?.total_seconds ?? 0,
    heartbeatCount: totals?.heartbeat_count ?? 0,
    projects,
    activityTotals,
  })
})

privateApi.get("/projects/:project", async (request, response) => {
  const userId = requireClerkUser(request, response)
  if (!userId || !configured(response, ["DATABASE_URL"])) return
  const projectName = z.string().trim().min(1).max(120).safeParse(request.params.project)
  if (!projectName.success) {
    response.status(400).json({ error: "Invalid project name." })
    return
  }

  const [totals] = await query<{ total_seconds: number; heartbeat_count: number }>(
    `SELECT COALESCE(SUM(duration_seconds), 0)::int AS total_seconds,
       COUNT(*)::int AS heartbeat_count
     FROM heartbeats WHERE user_id = $1 AND project = $2`,
    [userId, projectName.data],
  )
  if (!totals?.heartbeat_count) {
    response.status(404).json({ error: "Project activity not found." })
    return
  }
  const activityTotals = await query<{ activity: string; seconds: number }>(
    `SELECT activity, SUM(duration_seconds)::int AS seconds
     FROM heartbeats WHERE user_id = $1 AND project = $2
     GROUP BY activity ORDER BY seconds DESC`,
    [userId, projectName.data],
  )
  const dailyActivity = await query<{ day: string; seconds: number }>(
    `SELECT to_char((started_at AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD') AS day,
       SUM(duration_seconds)::int AS seconds
     FROM heartbeats
     WHERE user_id = $1 AND project = $2
       AND started_at >= now() - interval '7 days'
     GROUP BY (started_at AT TIME ZONE 'UTC')::date
     ORDER BY day`,
    [userId, projectName.data],
  )
  const recentHeartbeats = await query<{
    id: string
    activity: string
    started_at: string
    duration_seconds: number
    source: string | null
  }>(
    `SELECT id, activity, started_at::text, duration_seconds, source
     FROM heartbeats WHERE user_id = $1 AND project = $2
     ORDER BY started_at DESC LIMIT 20`,
    [userId, projectName.data],
  )
  response.setHeader("Cache-Control", "no-store")
  response.json({
    project: projectName.data,
    totalSeconds: totals.total_seconds,
    heartbeatCount: totals.heartbeat_count,
    activityTotals,
    dailyActivity,
    recentHeartbeats,
  })
})

privateApi.get("/work-tokens", async (request, response) => {
  const userId = requireClerkUser(request, response)
  if (!userId || !configured(response, ["DATABASE_URL"])) return
  const tokens = await query<{
    id: string
    name: string
    token_prefix: string
    created_at: string
    last_used_at: string | null
  }>(
    `SELECT id, name, token_prefix, created_at::text, last_used_at::text
     FROM work_tokens WHERE user_id = $1 AND revoked_at IS NULL
     ORDER BY created_at DESC`,
    [userId],
  )
  response.setHeader("Cache-Control", "no-store")
  response.json({ tokens })
})

privateApi.post("/work-tokens", async (request, response) => {
  const userId = requireClerkUser(request, response)
  if (!userId || !configured(response, ["DATABASE_URL"])) return
  const body = tokenNameSchema.safeParse(request.body)
  if (!body.success) {
    response.status(400).json({ error: "Token name must be between 1 and 80 characters." })
    return
  }

  const [activeTokens] = await query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM work_tokens WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  )
  if ((activeTokens?.count ?? 0) >= 20) {
    response.status(409).json({ error: "You can have up to 20 active Work Tokens." })
    return
  }

  const token = `st_${randomBytes(32).toString("base64url")}`
  const id = randomUUID()
  await query(
    `INSERT INTO work_tokens (id, user_id, name, token_hash, token_prefix)
     VALUES ($1, $2, $3, $4, $5)`,
    [id, userId, body.data.name, hash(token), token.slice(0, 11)],
  )
  response.status(201).json({ token: { id, name: body.data.name, prefix: token.slice(0, 11) }, secret: token })
})

privateApi.delete("/work-tokens/:id", async (request, response) => {
  const userId = requireClerkUser(request, response)
  if (!userId || !configured(response, ["DATABASE_URL"])) return
  const result = await query<{ id: string }>(
    `UPDATE work_tokens SET revoked_at = now()
     WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
     RETURNING id`,
    [request.params.id, userId],
  )
  if (!result.length) {
    response.status(404).json({ error: "Active Work Token not found." })
    return
  }
  response.status(204).end()
})

privateApi.get("/integrations/hackclub", async (request, response) => {
  const userId = requireClerkUser(request, response)
  if (!userId || !configured(response, ["DATABASE_URL"])) return
  const [account] = await query<{
    email: string | null
    display_name: string | null
    linked_at: string
  }>(
    `SELECT email, display_name, linked_at::text
     FROM hackclub_accounts WHERE user_id = $1`,
    [userId],
  )
  response.json({ connected: Boolean(account), account: account ?? null })
})

privateApi.get("/integrations/hackclub/connect", async (request, response) => {
  const userId = requireClerkUser(request, response)
  if (!userId || !configured(response, [
    "DATABASE_URL",
    "HACKCLUB_CLIENT_ID",
    "HACKCLUB_CLIENT_SECRET",
    "HACKCLUB_REDIRECT_URI",
  ])) return

  const state = randomBytes(32).toString("base64url")
  const verifier = randomBytes(48).toString("base64url")
  const challenge = createHash("sha256").update(verifier).digest("base64url")
  await query(
    `INSERT INTO oauth_states (state_hash, user_id, code_verifier, expires_at)
     VALUES ($1, $2, $3, now() + interval '10 minutes')`,
    [hash(state), userId, verifier],
  )
  const authorizeUrl = new URL(`${hackClubIssuer}/oauth/authorize`)
  authorizeUrl.search = new URLSearchParams({
    client_id: process.env.HACKCLUB_CLIENT_ID!,
    redirect_uri: process.env.HACKCLUB_REDIRECT_URI!,
    response_type: "code",
    scope: "openid profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString()
  response.redirect(authorizeUrl.toString())
})

privateApi.delete("/integrations/hackclub", async (request, response) => {
  const userId = requireClerkUser(request, response)
  if (!userId || !configured(response, ["DATABASE_URL"])) return
  await query(`DELETE FROM hackclub_accounts WHERE user_id = $1`, [userId])
  response.status(204).end()
})

app.get("/api/integrations/hackclub/callback", async (request, response) => {
  const redirect = new URL("/app/integrations", appUrl)
  const state = typeof request.query.state === "string" ? request.query.state : ""
  const code = typeof request.query.code === "string" ? request.query.code : ""
  if (!configured(response, [
    "DATABASE_URL",
    "HACKCLUB_CLIENT_ID",
    "HACKCLUB_CLIENT_SECRET",
    "HACKCLUB_REDIRECT_URI",
  ])) return

  if (!state || !code || request.query.error) {
    redirect.searchParams.set("hackclub", request.query.error ? "denied" : "expired")
    response.redirect(redirect.toString())
    return
  }

  const oauthState = await consumeHackClubState(state)
  if (!oauthState) {
    redirect.searchParams.set("hackclub", "expired")
    response.redirect(redirect.toString())
    return
  }

  try {
    const tokenResponse = await fetch(`${hackClubIssuer}/oauth/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: process.env.HACKCLUB_CLIENT_ID!,
        client_secret: process.env.HACKCLUB_CLIENT_SECRET!,
        redirect_uri: process.env.HACKCLUB_REDIRECT_URI!,
        code_verifier: oauthState.code_verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!tokenResponse.ok) {
      throw new Error(`Hack Club token exchange returned ${tokenResponse.status}`)
    }
    const tokens = z.object({ access_token: z.string().min(1) }).parse(await tokenResponse.json())
    const profile = await hackClubProfile(tokens.access_token)
    await query(
      `INSERT INTO hackclub_accounts (user_id, provider_user_id, email, display_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET
         provider_user_id = EXCLUDED.provider_user_id,
         email = EXCLUDED.email,
         display_name = EXCLUDED.display_name,
         linked_at = now()`,
      [oauthState.user_id, profile.sub, profile.email ?? null, profile.name ?? null],
    )
    redirect.searchParams.set("hackclub", "connected")
  } catch (error) {
    console.error("Hack Club OAuth callback failed:", error)
    redirect.searchParams.set("hackclub", "error")
  }
  response.redirect(redirect.toString())
})

app.use("/api", privateApi)

app.use("/api", (_request, response) => {
  response.status(404).json({ error: "API route not found." })
})

const projectRoot = process.cwd()
const builtClient = path.join(projectRoot, "dist")
app.use(express.static(builtClient))
app.get("/{*path}", (_request, response, next) => {
  response.sendFile(path.join(builtClient, "index.html"), (error) => {
    if (error) next(error)
  })
})

app.use((error: unknown, _request: Request, response: Response, _next: (error?: unknown) => void) => {
  console.error("API request failed:", error)
  if (response.headersSent) return
  const status =
    typeof error === "object" && error !== null && "status" in error &&
    typeof error.status === "number" && error.status >= 400 && error.status < 500
      ? error.status
      : 500
  response.status(status).json({
    error: status === 500 ? "An unexpected server error occurred." : "Invalid request.",
  })
})

await ensureSchema()
app.listen(port, () => {
  console.log(`Surfer Time API listening on http://localhost:${port}`)
  if (!process.env.CLERK_SECRET_KEY) console.warn("CLERK_SECRET_KEY is missing; private API routes will return 503.")
  if (!process.env.DATABASE_URL) console.warn("DATABASE_URL is missing; data routes will return 503.")
})
