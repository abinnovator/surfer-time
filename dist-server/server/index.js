import "dotenv/config";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { clerkMiddleware, getAuth } from "@clerk/express";
import { Router } from "express";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { z } from "zod";
import { ensureSchema, query } from "./db.js";
import { openApiSpec } from "./openapi.js";
const port = Number(process.env.PORT ?? 3001);
const appUrl = process.env.APP_URL ?? "http://localhost:5173";
const hackClubIssuer = "https://auth.hackclub.com";
const githubAuthorizeUrl = "https://github.com/login/oauth/authorize";
const activityTypes = ["hands_on", "ai_assisted", "reviewing", "testing", "other"];
const folderNameSchema = z.string()
    .trim()
    .min(1)
    .max(120)
    .refine((value) => value !== "." && value !== ".." && !/[\\/]/.test(value), {
    message: "Use the opened workspace folder name, not a path.",
});
const repositoryRemoteSchema = z.string().trim().min(1).max(500).nullable().optional();
const heartbeatSchema = z.object({
    heartbeatId: z.string().uuid(),
    projectName: folderNameSchema.optional(),
    project: folderNameSchema.optional(),
    repositoryUrl: repositoryRemoteSchema,
    language: z.string().trim().min(1).max(60).nullable().optional(),
    editor: z.string().trim().min(1).max(80).nullable().optional(),
    operatingSystem: z.string().trim().min(1).max(80).nullable().optional(),
    activity: z.enum(activityTypes),
    startedAt: z.string().datetime({ offset: true }),
    endedAt: z.string().datetime({ offset: true }),
    durationSeconds: z.number().int().min(1).max(900),
    source: z.string().trim().max(80).optional(),
}).refine((value) => Boolean(value.projectName || value.project), {
    path: ["projectName"],
    message: "projectName must be the name of the folder opened in the editor.",
}).transform((value) => ({ ...value, projectName: value.projectName ?? value.project ?? "" }));
const tokenNameSchema = z.object({
    name: z.string().trim().min(1).max(80),
});
function hash(value) {
    return createHash("sha256").update(value).digest("hex");
}
function escapeXml(value) {
    const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&apos;",
    };
    return value.replace(/[&<>"']/g, (character) => entities[character] ?? character);
}
function badgeDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}
function normalizeGitHubRepositoryUrl(remote) {
    if (!remote)
        return null;
    const scpRemote = remote.match(/^git@github\.com:([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?$/i);
    const webRemote = (() => {
        try {
            const url = new URL(remote);
            if (url.protocol !== "https:" ||
                url.hostname.toLowerCase() !== "github.com" ||
                url.port ||
                url.username ||
                url.password ||
                url.search ||
                url.hash)
                return null;
            const parts = url.pathname.split("/").filter(Boolean);
            if (parts.length !== 2)
                return null;
            const decoded = parts.map((part) => decodeURIComponent(part).replace(/\.git$/i, ""));
            if (!decoded.every((part) => /^[A-Za-z0-9_.-]+$/.test(part)))
                return null;
            return decoded.join("/");
        }
        catch {
            return null;
        }
    })();
    const path = scpRemote?.[1] ?? webRemote;
    if (!path) {
        throw new Error("repositoryUrl must be a GitHub repository remote URL.");
    }
    return `https://github.com/${path.replace(/\.git$/i, "")}`;
}
function configured(response, required) {
    const missing = required.filter((key) => !process.env[key]);
    if (!missing.length)
        return true;
    response.status(503).json({
        error: "This feature is not configured on the server.",
        missing,
    });
    return false;
}
function sendOAuthAuthorization(response, request, authorizeUrl) {
    const acceptsJson = request.get("accept")
        ?.split(",")
        .some((mediaType) => mediaType.trim().split(";")[0] === "application/json");
    if (acceptsJson) {
        response.setHeader("Cache-Control", "no-store");
        response.json({ authorizationUrl: authorizeUrl.toString() });
        return;
    }
    response.redirect(authorizeUrl.toString());
}
function requireClerkUser(request, response) {
    if (!configured(response, ["CLERK_SECRET_KEY"]))
        return null;
    const auth = getAuth(request);
    if (!auth.userId) {
        response.status(401).json({ error: "Sign in is required." });
        return null;
    }
    return auth.userId;
}
async function consumeOAuthState(provider, state) {
    const [record] = await query(`DELETE FROM oauth_states
     WHERE state_hash = $1 AND expires_at > now()
     RETURNING user_id, code_verifier`, [hash(`${provider}:${state}`)]);
    return record;
}
async function hackClubProfile(accessToken) {
    const response = await fetch(`${hackClubIssuer}/oauth/userinfo`, {
        headers: { authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
        throw new Error(`Hack Club userinfo returned ${response.status}`);
    }
    return z.object({
        sub: z.string().min(1),
        email: z.string().email().optional(),
        name: z.string().max(200).optional(),
    }).parse(await response.json());
}
async function githubProfile(accessToken) {
    const response = await fetch("https://api.github.com/user", {
        headers: {
            accept: "application/vnd.github+json",
            authorization: `Bearer ${accessToken}`,
            "x-github-api-version": "2022-11-28",
            "user-agent": "Surfer-Time",
        },
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
        throw new Error(`GitHub user API returned ${response.status}`);
    }
    return z.object({
        id: z.number().int().positive(),
        login: z.string().min(1).max(100),
        name: z.string().max(200).nullable().optional(),
        avatar_url: z.string().url().optional(),
    }).parse(await response.json());
}
export const app = express();
let schemaInitialization;
export function initializeServer() {
    schemaInitialization ??= ensureSchema().catch((error) => {
        schemaInitialization = undefined;
        throw error;
    });
    return schemaInitialization;
}
app.disable("x-powered-by");
app.set("trust proxy", process.env.TRUST_PROXY === "1");
app.use(helmet({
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
}));
app.use(express.json({ limit: "16kb" }));
const publicApi = Router();
publicApi.get("/openapi.json", (_request, response) => {
    response.json(openApiSpec);
});
const heartbeatLimit = rateLimit({
    windowMs: 60_000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
});
publicApi.get("/health", (_request, response) => {
    response.json({ status: "ok" });
});
publicApi.get("/users/:id/profile", async (request, response) => {
    if (!configured(response, ["DATABASE_URL", "CLERK_SECRET_KEY"]))
        return;
    const userId = z.string().regex(/^user_[A-Za-z0-9]+$/).safeParse(request.params.id);
    if (!userId.success) {
        response.status(404).json({ error: "Public profile not found." });
        return;
    }
    const clerkResponse = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(userId.data)}`, {
        headers: { authorization: `Bearer ${process.env.CLERK_SECRET_KEY}` },
        signal: AbortSignal.timeout(10_000),
    });
    if (clerkResponse.status === 404) {
        response.status(404).json({ error: "Public profile not found." });
        return;
    }
    if (!clerkResponse.ok) {
        throw new Error(`Clerk user lookup returned ${clerkResponse.status}`);
    }
    const clerkUser = z.object({
        id: z.string(),
        username: z.string().nullable().optional(),
        first_name: z.string().nullable().optional(),
        last_name: z.string().nullable().optional(),
        image_url: z.string().url().nullable().optional(),
        unsafe_metadata: z.record(z.string(), z.unknown()).optional(),
    }).parse(await clerkResponse.json());
    if (clerkUser.unsafe_metadata?.surferTimeProfilePublic !== true) {
        response.status(404).json({ error: "Public profile not found." });
        return;
    }
    const projects = await query(`SELECT h.project_name, SUM(h.duration_seconds)::int AS total_seconds, p.github_url
     FROM heartbeats h
     LEFT JOIN tracked_projects p ON p.user_id = h.user_id AND p.project_name = h.project_name
     WHERE h.user_id = $1
     GROUP BY h.project_name, p.github_url
     ORDER BY total_seconds DESC
     LIMIT 8`, [userId.data]);
    const languages = await query(`SELECT language, SUM(duration_seconds)::int AS seconds
     FROM heartbeats
     WHERE user_id = $1 AND language IS NOT NULL
     GROUP BY language
     ORDER BY seconds DESC
     LIMIT 12`, [userId.data]);
    const editors = await query(`SELECT editor, SUM(duration_seconds)::int AS seconds
     FROM heartbeats
     WHERE user_id = $1 AND editor IS NOT NULL
     GROUP BY editor
     ORDER BY seconds DESC
     LIMIT 12`, [userId.data]);
    const operatingSystems = await query(`SELECT operating_system, SUM(duration_seconds)::int AS seconds
     FROM heartbeats
     WHERE user_id = $1 AND operating_system IS NOT NULL
     GROUP BY operating_system
     ORDER BY seconds DESC
     LIMIT 12`, [userId.data]);
    const todayUtc = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
    const activityStart = new Date(todayUtc - 364 * 24 * 60 * 60 * 1000);
    const activityEnd = new Date(todayUtc + 24 * 60 * 60 * 1000);
    const dailyActivity = await query(`WITH days AS (
       SELECT day_start
       FROM generate_series(
         $2::timestamptz AT TIME ZONE 'UTC',
         ($3::timestamptz AT TIME ZONE 'UTC') - INTERVAL '1 day',
         INTERVAL '1 day'
       ) AS generated_days(day_start)
     )
     SELECT TO_CHAR(days.day_start, 'YYYY-MM-DD') AS day,
       COALESCE(SUM(h.duration_seconds), 0)::int AS seconds
     FROM days
     LEFT JOIN heartbeats h
       ON h.user_id = $1
       AND h.started_at >= (days.day_start AT TIME ZONE 'UTC')
       AND h.started_at < ((days.day_start + INTERVAL '1 day') AT TIME ZONE 'UTC')
     GROUP BY days.day_start
     ORDER BY days.day_start`, [userId.data, activityStart.toISOString(), activityEnd.toISOString()]);
    const [totals] = await query(`SELECT COALESCE(SUM(duration_seconds), 0)::int AS total_seconds
     FROM heartbeats WHERE user_id = $1`, [userId.data]);
    const name = [clerkUser.first_name, clerkUser.last_name].filter(Boolean).join(" ")
        || clerkUser.username
        || "Surfer Time user";
    response.setHeader("Cache-Control", "no-store");
    response.json({
        id: clerkUser.id,
        name,
        username: clerkUser.username ?? clerkUser.id,
        avatarUrl: clerkUser.image_url ?? null,
        totalSeconds: totals?.total_seconds ?? 0,
        projects,
        languages,
        editors,
        operatingSystems,
        dailyActivity,
    });
});
publicApi.get("/users/:id/badge.svg", async (request, response) => {
    if (!configured(response, ["DATABASE_URL", "CLERK_SECRET_KEY"]))
        return;
    const userId = z.string().regex(/^user_[A-Za-z0-9]+$/).safeParse(request.params.id);
    if (!userId.success) {
        response.status(404).type("text").send("Public profile not found.");
        return;
    }
    const clerkResponse = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(userId.data)}`, {
        headers: { authorization: `Bearer ${process.env.CLERK_SECRET_KEY}` },
        signal: AbortSignal.timeout(10_000),
    });
    if (clerkResponse.status === 404) {
        response.status(404).type("text").send("Public profile not found.");
        return;
    }
    if (!clerkResponse.ok) {
        throw new Error(`Clerk user lookup returned ${clerkResponse.status}`);
    }
    const clerkUser = z.object({
        unsafe_metadata: z.record(z.string(), z.unknown()).optional(),
    }).parse(await clerkResponse.json());
    if (clerkUser.unsafe_metadata?.surferTimeProfilePublic !== true) {
        response.status(404).type("text").send("Public profile not found.");
        return;
    }
    const languages = await query(`WITH language_totals AS (
       SELECT language, SUM(duration_seconds)::int AS seconds
       FROM heartbeats
       WHERE user_id = $1 AND language IS NOT NULL
       GROUP BY language
     ),
     ranked_languages AS (
       SELECT language, seconds,
         ROW_NUMBER() OVER (ORDER BY seconds DESC, language ASC) AS place
       FROM language_totals
     ),
     badge_languages AS (
       SELECT language, seconds, place
       FROM ranked_languages
       WHERE place <= 7
       UNION ALL
       SELECT 'Other', SUM(seconds)::int, 8
       FROM ranked_languages
       WHERE place > 7
       HAVING COUNT(*) > 0
     )
     SELECT language, seconds
     FROM badge_languages
     ORDER BY place`, [userId.data]);
    const colors = ["#6e9a80", "#d18b55", "#a9b07a", "#b96f5d", "#8d8670", "#668789", "#b7a06a", "#555956"];
    const totalSeconds = languages.reduce((sum, item) => sum + item.seconds, 0);
    const chartX = 36;
    const chartWidth = 888;
    const chartY = 78;
    const chartHeight = 14;
    let segmentX = chartX;
    const segments = languages.map((item, index) => {
        const width = totalSeconds ? (item.seconds / totalSeconds) * chartWidth : 0;
        const segment = `<rect x="${segmentX.toFixed(2)}" y="${chartY}" width="${width.toFixed(2)}" height="${chartHeight}" fill="${colors[index % colors.length]}" />`;
        segmentX += width;
        return segment;
    }).join("");
    const languageRows = languages.map((item, index) => {
        const column = index < 4 ? 0 : 1;
        const row = index % 4;
        const x = column === 0 ? 46 : 506;
        const y = 132 + row * 35;
        const name = escapeXml(item.language);
        const label = escapeXml(`${Array.from(item.language).slice(0, 27).join("")}${Array.from(item.language).length > 27 ? "…" : ""}`);
        return `<g><title>${name}: ${badgeDuration(item.seconds)}</title><circle cx="${x}" cy="${y - 4}" r="8" fill="${colors[index % colors.length]}" /><text x="${x + 20}" y="${y}" fill="#dedbd5" font-family="Arial, sans-serif" font-size="16">${label} · ${badgeDuration(item.seconds)}</text></g>`;
    }).join("");
    const badgeHeight = Math.max(168, 112 + Math.ceil(languages.length / 2) * 35);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${badgeHeight}" viewBox="0 0 960 ${badgeHeight}" role="img" aria-labelledby="title description"><title id="title">Surfer Time stats</title><desc id="description">Language breakdown for a public Surfer Time profile. Total tracked language time: ${badgeDuration(totalSeconds)}.</desc><rect x="1" y="1" width="958" height="${badgeHeight - 2}" rx="14" fill="#222221" stroke="#68645e" stroke-width="2"/><text x="36" y="48" fill="#d18b55" font-family="Arial, sans-serif" font-size="27" font-weight="700">Surfer Time Stats</text><text x="924" y="47" text-anchor="end" fill="#aaa59c" font-family="Arial, sans-serif" font-size="13">${badgeDuration(totalSeconds)} tracked</text><defs><clipPath id="bar"><rect x="${chartX}" y="${chartY}" width="${chartWidth}" height="${chartHeight}" rx="7"/></clipPath></defs><g clip-path="url(#bar)">${segments || `<rect x="${chartX}" y="${chartY}" width="${chartWidth}" height="${chartHeight}" fill="#444440"/>`}</g>${languageRows || `<text x="36" y="132" fill="#aaa59c" font-family="Arial, sans-serif" font-size="16">No language activity recorded yet.</text>`}</svg>`;
    response.setHeader("Cache-Control", "no-store");
    response.type("image/svg+xml").send(svg);
});
publicApi.post("/heartbeats", heartbeatLimit, async (request, response) => {
    if (!configured(response, ["DATABASE_URL"]))
        return;
    const bearer = request.get("authorization")?.match(/^Bearer (st_[A-Za-z0-9_-]+)$/)?.[1];
    if (!bearer) {
        response.status(401).json({ error: "A Work Token bearer credential is required." });
        return;
    }
    const body = heartbeatSchema.safeParse(request.body);
    if (!body.success) {
        response.status(400).json({ error: "Invalid heartbeat payload.", issues: body.error.issues });
        return;
    }
    const { startedAt, endedAt, durationSeconds } = body.data;
    let githubUrl;
    try {
        githubUrl = normalizeGitHubRepositoryUrl(body.data.repositoryUrl);
    }
    catch (error) {
        response.status(400).json({ error: error instanceof Error ? error.message : "Invalid GitHub repository URL." });
        return;
    }
    const start = Date.parse(startedAt);
    const end = Date.parse(endedAt);
    const now = Date.now();
    if (end < start ||
        Math.abs(end - start - durationSeconds * 1000) > 60_000 ||
        end > now + 60_000 ||
        start < now - 7 * 24 * 60 * 60 * 1000) {
        response.status(400).json({ error: "Heartbeat times are outside the allowed range." });
        return;
    }
    const [token] = await query(`UPDATE work_tokens SET last_used_at = now()
     WHERE token_hash = $1 AND revoked_at IS NULL
     RETURNING id, user_id`, [hash(bearer)]);
    if (!token) {
        response.status(401).json({ error: "Work Token is invalid or revoked." });
        return;
    }
    const [inserted] = await query(`INSERT INTO heartbeats
      (id, user_id, heartbeat_id, project, project_name, activity, language, editor, operating_system, started_at, ended_at, duration_seconds, source)
     VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     ON CONFLICT (user_id, heartbeat_id) DO NOTHING
     RETURNING id`, [
        randomUUID(),
        token.user_id,
        body.data.heartbeatId,
        body.data.projectName,
        body.data.activity,
        body.data.language ?? null,
        body.data.editor ?? null,
        body.data.operatingSystem ?? null,
        startedAt,
        endedAt,
        durationSeconds,
        body.data.source ?? null,
    ]);
    await query(`INSERT INTO tracked_projects (user_id, project_name, github_url)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, project_name) DO UPDATE SET
       github_url = COALESCE(EXCLUDED.github_url, tracked_projects.github_url),
       updated_at = now()`, [token.user_id, body.data.projectName, githubUrl]);
    response.status(inserted ? 201 : 200).json({
        accepted: Boolean(inserted),
        duplicate: !inserted,
        id: inserted?.id,
    });
});
app.use("/api", publicApi);
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec, {
    customSiteTitle: "Surfer Time API",
    swaggerOptions: {
        persistAuthorization: false,
        displayRequestDuration: true,
        filter: true,
    },
}));
const privateApi = Router();
if (process.env.CLERK_SECRET_KEY) {
    privateApi.use(clerkMiddleware());
}
privateApi.get("/auth/me", (request, response) => {
    const userId = requireClerkUser(request, response);
    if (userId)
        response.json({ userId });
});
privateApi.get("/dashboard", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, ["DATABASE_URL"]))
        return;
    const [totals] = await query(`SELECT COALESCE(SUM(duration_seconds), 0)::int AS total_seconds,
       COUNT(*)::int AS heartbeat_count
     FROM heartbeats WHERE user_id = $1`, [userId]);
    const projects = await query(`SELECT h.project_name, p.github_url, SUM(h.duration_seconds)::int AS total_seconds,
       MAX(h.ended_at)::text AS last_active
     FROM heartbeats h
     LEFT JOIN tracked_projects p ON p.user_id = h.user_id AND p.project_name = h.project_name
     WHERE h.user_id = $1
     GROUP BY h.project_name, p.github_url ORDER BY last_active DESC`, [userId]);
    const activityTotals = await query(`SELECT activity, SUM(duration_seconds)::int AS seconds
     FROM heartbeats WHERE user_id = $1
     GROUP BY activity ORDER BY seconds DESC`, [userId]);
    response.setHeader("Cache-Control", "no-store");
    response.json({
        totalSeconds: totals?.total_seconds ?? 0,
        heartbeatCount: totals?.heartbeat_count ?? 0,
        projects,
        activityTotals,
    });
});
privateApi.get("/projects/:projectName", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, ["DATABASE_URL"]))
        return;
    const projectName = folderNameSchema.safeParse(request.params.projectName);
    if (!projectName.success) {
        response.status(400).json({ error: "Invalid project name." });
        return;
    }
    const [totals] = await query(`SELECT COALESCE(SUM(duration_seconds), 0)::int AS total_seconds,
       COUNT(*)::int AS heartbeat_count
     FROM heartbeats WHERE user_id = $1 AND project_name = $2`, [userId, projectName.data]);
    if (!totals?.heartbeat_count) {
        response.status(404).json({ error: "Project activity not found." });
        return;
    }
    const [projectRecord] = await query(`SELECT github_url FROM tracked_projects WHERE user_id = $1 AND project_name = $2`, [userId, projectName.data]);
    const activityTotals = await query(`SELECT activity, SUM(duration_seconds)::int AS seconds
     FROM heartbeats WHERE user_id = $1 AND project_name = $2
     GROUP BY activity ORDER BY seconds DESC`, [userId, projectName.data]);
    const dailyActivity = await query(`SELECT to_char((started_at AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD') AS day,
       SUM(duration_seconds)::int AS seconds
     FROM heartbeats
     WHERE user_id = $1 AND project_name = $2
       AND started_at >= now() - interval '7 days'
     GROUP BY (started_at AT TIME ZONE 'UTC')::date
     ORDER BY day`, [userId, projectName.data]);
    const recentHeartbeats = await query(`SELECT id, activity, started_at::text, duration_seconds, source
     FROM heartbeats WHERE user_id = $1 AND project_name = $2
     ORDER BY started_at DESC LIMIT 20`, [userId, projectName.data]);
    response.setHeader("Cache-Control", "no-store");
    response.json({
        projectName: projectName.data,
        githubUrl: projectRecord?.github_url ?? null,
        totalSeconds: totals.total_seconds,
        heartbeatCount: totals.heartbeat_count,
        activityTotals,
        dailyActivity,
        recentHeartbeats,
    });
});
privateApi.get("/work-tokens", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, ["DATABASE_URL"]))
        return;
    const tokens = await query(`SELECT id, name, token_prefix, created_at::text, last_used_at::text
     FROM work_tokens WHERE user_id = $1 AND revoked_at IS NULL
     ORDER BY created_at DESC`, [userId]);
    response.setHeader("Cache-Control", "no-store");
    response.json({ tokens });
});
privateApi.post("/work-tokens", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, ["DATABASE_URL"]))
        return;
    const body = tokenNameSchema.safeParse(request.body);
    if (!body.success) {
        response.status(400).json({ error: "Token name must be between 1 and 80 characters." });
        return;
    }
    const [activeTokens] = await query(`SELECT COUNT(*)::int AS count FROM work_tokens WHERE user_id = $1 AND revoked_at IS NULL`, [userId]);
    if ((activeTokens?.count ?? 0) >= 20) {
        response.status(409).json({ error: "You can have up to 20 active Work Tokens." });
        return;
    }
    const token = `st_${randomBytes(32).toString("base64url")}`;
    const id = randomUUID();
    await query(`INSERT INTO work_tokens (id, user_id, name, token_hash, token_prefix)
     VALUES ($1, $2, $3, $4, $5)`, [id, userId, body.data.name, hash(token), token.slice(0, 11)]);
    response.status(201).json({ token: { id, name: body.data.name, prefix: token.slice(0, 11) }, secret: token });
});
privateApi.delete("/work-tokens/:id", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, ["DATABASE_URL"]))
        return;
    const result = await query(`UPDATE work_tokens SET revoked_at = now()
     WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
     RETURNING id`, [request.params.id, userId]);
    if (!result.length) {
        response.status(404).json({ error: "Active Work Token not found." });
        return;
    }
    response.status(204).end();
});
privateApi.get("/integrations/github", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, ["DATABASE_URL"]))
        return;
    const [account] = await query(`SELECT login, display_name, avatar_url, linked_at::text
     FROM github_accounts WHERE user_id = $1`, [userId]);
    response.setHeader("Cache-Control", "no-store");
    response.json({ connected: Boolean(account), account: account ?? null });
});
privateApi.get("/integrations/github/connect", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, [
        "DATABASE_URL",
        "GITHUB_CLIENT_ID",
        "GITHUB_CLIENT_SECRET",
        "GITHUB_REDIRECT_URI",
    ]))
        return;
    const state = randomBytes(32).toString("base64url");
    await query(`INSERT INTO oauth_states (state_hash, user_id, code_verifier, expires_at)
     VALUES ($1, $2, '', now() + interval '10 minutes')`, [hash(`github:${state}`), userId]);
    const authorizeUrl = new URL(githubAuthorizeUrl);
    authorizeUrl.search = new URLSearchParams({
        client_id: process.env.GITHUB_CLIENT_ID,
        redirect_uri: process.env.GITHUB_REDIRECT_URI,
        scope: "read:user",
        state,
    }).toString();
    sendOAuthAuthorization(response, request, authorizeUrl);
});
privateApi.delete("/integrations/github", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, ["DATABASE_URL"]))
        return;
    await query(`DELETE FROM github_accounts WHERE user_id = $1`, [userId]);
    response.status(204).end();
});
privateApi.get("/integrations/hackclub", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, ["DATABASE_URL"]))
        return;
    const [account] = await query(`SELECT email, display_name, linked_at::text
     FROM hackclub_accounts WHERE user_id = $1`, [userId]);
    response.json({ connected: Boolean(account), account: account ?? null });
});
privateApi.get("/integrations/hackclub/connect", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, [
        "DATABASE_URL",
        "HACKCLUB_CLIENT_ID",
        "HACKCLUB_CLIENT_SECRET",
        "HACKCLUB_REDIRECT_URI",
    ]))
        return;
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    await query(`INSERT INTO oauth_states (state_hash, user_id, code_verifier, expires_at)
     VALUES ($1, $2, $3, now() + interval '10 minutes')`, [hash(`hackclub:${state}`), userId, verifier]);
    const authorizeUrl = new URL(`${hackClubIssuer}/oauth/authorize`);
    authorizeUrl.search = new URLSearchParams({
        client_id: process.env.HACKCLUB_CLIENT_ID,
        redirect_uri: process.env.HACKCLUB_REDIRECT_URI,
        response_type: "code",
        scope: "openid profile",
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
    }).toString();
    sendOAuthAuthorization(response, request, authorizeUrl);
});
privateApi.delete("/integrations/hackclub", async (request, response) => {
    const userId = requireClerkUser(request, response);
    if (!userId || !configured(response, ["DATABASE_URL"]))
        return;
    await query(`DELETE FROM hackclub_accounts WHERE user_id = $1`, [userId]);
    response.status(204).end();
});
app.get("/api/integrations/hackclub/callback", async (request, response) => {
    const redirect = new URL("/app/integrations", appUrl);
    const state = typeof request.query.state === "string" ? request.query.state : "";
    const code = typeof request.query.code === "string" ? request.query.code : "";
    if (!configured(response, [
        "DATABASE_URL",
        "HACKCLUB_CLIENT_ID",
        "HACKCLUB_CLIENT_SECRET",
        "HACKCLUB_REDIRECT_URI",
    ]))
        return;
    if (!state || !code || request.query.error) {
        redirect.searchParams.set("hackclub", request.query.error ? "denied" : "expired");
        response.redirect(redirect.toString());
        return;
    }
    const oauthState = await consumeOAuthState("hackclub", state);
    if (!oauthState) {
        redirect.searchParams.set("hackclub", "expired");
        response.redirect(redirect.toString());
        return;
    }
    try {
        const tokenResponse = await fetch(`${hackClubIssuer}/oauth/token`, {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                grant_type: "authorization_code",
                code,
                client_id: process.env.HACKCLUB_CLIENT_ID,
                client_secret: process.env.HACKCLUB_CLIENT_SECRET,
                redirect_uri: process.env.HACKCLUB_REDIRECT_URI,
                code_verifier: oauthState.code_verifier,
            }),
            signal: AbortSignal.timeout(10_000),
        });
        if (!tokenResponse.ok) {
            throw new Error(`Hack Club token exchange returned ${tokenResponse.status}`);
        }
        const tokens = z.object({ access_token: z.string().min(1) }).parse(await tokenResponse.json());
        const profile = await hackClubProfile(tokens.access_token);
        await query(`INSERT INTO hackclub_accounts (user_id, provider_user_id, email, display_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET
         provider_user_id = EXCLUDED.provider_user_id,
         email = EXCLUDED.email,
         display_name = EXCLUDED.display_name,
         linked_at = now()`, [oauthState.user_id, profile.sub, profile.email ?? null, profile.name ?? null]);
        redirect.searchParams.set("hackclub", "connected");
    }
    catch (error) {
        console.error("Hack Club OAuth callback failed:", error);
        redirect.searchParams.set("hackclub", "error");
    }
    response.redirect(redirect.toString());
});
app.get("/api/integrations/github/callback", async (request, response) => {
    const redirect = new URL("/app/integrations", appUrl);
    const state = typeof request.query.state === "string" ? request.query.state : "";
    const code = typeof request.query.code === "string" ? request.query.code : "";
    if (!configured(response, [
        "DATABASE_URL",
        "GITHUB_CLIENT_ID",
        "GITHUB_CLIENT_SECRET",
        "GITHUB_REDIRECT_URI",
    ]))
        return;
    if (!state || !code || request.query.error) {
        redirect.searchParams.set("github", request.query.error ? "denied" : "expired");
        response.redirect(redirect.toString());
        return;
    }
    const oauthState = await consumeOAuthState("github", state);
    if (!oauthState) {
        redirect.searchParams.set("github", "expired");
        response.redirect(redirect.toString());
        return;
    }
    try {
        const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
            method: "POST",
            headers: {
                accept: "application/json",
                "content-type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
                client_id: process.env.GITHUB_CLIENT_ID,
                client_secret: process.env.GITHUB_CLIENT_SECRET,
                code,
                redirect_uri: process.env.GITHUB_REDIRECT_URI,
                state,
            }),
            signal: AbortSignal.timeout(10_000),
        });
        if (!tokenResponse.ok) {
            throw new Error(`GitHub token exchange returned ${tokenResponse.status}`);
        }
        const tokens = z.object({ access_token: z.string().min(1) }).parse(await tokenResponse.json());
        const profile = await githubProfile(tokens.access_token);
        await query(`INSERT INTO github_accounts (user_id, provider_user_id, login, display_name, avatar_url)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE SET
         provider_user_id = EXCLUDED.provider_user_id,
         login = EXCLUDED.login,
         display_name = EXCLUDED.display_name,
         avatar_url = EXCLUDED.avatar_url,
         linked_at = now()`, [
            oauthState.user_id,
            String(profile.id),
            profile.login,
            profile.name ?? null,
            profile.avatar_url ?? null,
        ]);
        redirect.searchParams.set("github", "connected");
    }
    catch (error) {
        console.error("GitHub OAuth callback failed:", error);
        redirect.searchParams.set("github", "error");
    }
    response.redirect(redirect.toString());
});
app.use("/api", privateApi);
app.use("/api", (_request, response) => {
    response.status(404).json({ error: "API route not found." });
});
const projectRoot = process.cwd();
const builtClient = path.join(projectRoot, "dist");
app.use(express.static(builtClient));
app.get("/{*path}", (_request, response, next) => {
    response.sendFile(path.join(builtClient, "index.html"), (error) => {
        if (error)
            next(error);
    });
});
app.use((error, _request, response, _next) => {
    console.error("API request failed:", error);
    if (response.headersSent)
        return;
    const status = typeof error === "object" && error !== null && "status" in error &&
        typeof error.status === "number" && error.status >= 400 && error.status < 500
        ? error.status
        : 500;
    response.status(status).json({
        error: status === 500 ? "An unexpected server error occurred." : "Invalid request.",
    });
});
export async function startServer() {
    await initializeServer();
    app.listen(port, () => {
        console.log(`Surfer Time API listening on http://localhost:${port}`);
        if (!process.env.CLERK_SECRET_KEY)
            console.warn("CLERK_SECRET_KEY is missing; private API routes will return 503.");
        if (!process.env.DATABASE_URL)
            console.warn("DATABASE_URL is missing; data routes will return 503.");
    });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    void startServer().catch((error) => {
        console.error("Surfer Time API failed to start:", error);
        process.exitCode = 1;
    });
}
