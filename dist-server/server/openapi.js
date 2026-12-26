export const openApiSpec = {
    openapi: "3.1.0",
    info: {
        title: "Surfer Time API",
        version: "1.0.0",
        description: "Record project activity using Work Tokens and read private summaries using a Clerk session. Heartbeats never include source code or prompt contents.",
        contact: { name: "Surfer Time" },
    },
    servers: [{ url: "/", description: "Current Surfer Time origin" }],
    tags: [
        { name: "Health", description: "Service status" },
        { name: "Heartbeats", description: "Work Token authenticated activity ingestion" },
        { name: "Account", description: "Clerk authenticated account and activity endpoints" },
        { name: "Work Tokens", description: "Create and revoke device credentials" },
        { name: "Integrations", description: "Connected identity providers" },
    ],
    paths: {
        "/api/health": {
            get: {
                tags: ["Health"],
                summary: "Check API status",
                operationId: "getHealth",
                responses: {
                    "200": {
                        description: "API is available",
                        content: {
                            "application/json": {
                                schema: { type: "object", properties: { status: { type: "string", const: "ok" } } },
                            },
                        },
                    },
                },
            },
        },
        "/api/users/{id}/profile": {
            get: {
                tags: ["Account"],
                summary: "Get a public Surfer Time profile",
                description: "Returns only profiles explicitly made public in the account settings. The response excludes email and private session data.",
                operationId: "getPublicProfile",
                parameters: [{
                        name: "id",
                        in: "path",
                        required: true,
                        schema: { type: "string", pattern: "^user_[A-Za-z0-9]+$" },
                    }],
                responses: {
                    "200": {
                        description: "Public profile, project and language totals, and daily activity for the past 365 days in UTC",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/PublicProfile" } } },
                    },
                    "404": { description: "Profile does not exist or has not been made public" },
                    "503": { $ref: "#/components/responses/NotConfigured" },
                },
            },
        },
        "/api/users/{id}/badge.svg": {
            get: {
                tags: ["Account"],
                summary: "Get a public profile language stats badge",
                description: "Returns a standalone SVG badge for profiles explicitly made public in account settings.",
                operationId: "getPublicProfileBadge",
                parameters: [{
                        name: "id",
                        in: "path",
                        required: true,
                        schema: { type: "string", pattern: "^user_[A-Za-z0-9]+$" },
                    }],
                responses: {
                    "200": {
                        description: "Language activity badge",
                        content: { "image/svg+xml": { schema: { type: "string" } } },
                    },
                    "404": { description: "Profile does not exist or has not been made public" },
                    "503": { $ref: "#/components/responses/NotConfigured" },
                },
            },
        },
        "/api/heartbeats": {
            post: {
                tags: ["Heartbeats"],
                summary: "Record a work heartbeat",
                description: "Requires a Work Token as a Bearer credential. Heartbeats are limited to 15 minutes each, may be at most seven days old, and are idempotent by heartbeatId for the token owner.",
                operationId: "createHeartbeat",
                security: [{ workToken: [] }],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/HeartbeatInput" },
                            example: {
                                heartbeatId: "e78ca881-57f5-4ae3-873b-13248ee5cc0b",
                                projectName: "surfer-time",
                                language: "TypeScript",
                                activity: "hands_on",
                                startedAt: "2026-11-29T10:00:00.000Z",
                                endedAt: "2026-11-29T10:05:00.000Z",
                                durationSeconds: 300,
                                source: "vscode",
                            },
                        },
                    },
                },
                responses: {
                    "201": {
                        description: "Heartbeat stored",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/HeartbeatResult" } } },
                    },
                    "200": {
                        description: "Duplicate heartbeat acknowledged; no extra time was recorded",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/HeartbeatResult" } } },
                    },
                    "400": { $ref: "#/components/responses/BadRequest" },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                    "429": { $ref: "#/components/responses/RateLimited" },
                    "503": { $ref: "#/components/responses/NotConfigured" },
                },
            },
        },
        "/api/auth/me": {
            get: {
                tags: ["Account"],
                summary: "Get the current account ID",
                operationId: "getCurrentAccount",
                security: [{ clerkSession: [] }],
                responses: {
                    "200": {
                        description: "Clerk account identity",
                        content: {
                            "application/json": {
                                schema: { type: "object", required: ["userId"], properties: { userId: { type: "string" } } },
                            },
                        },
                    },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                },
            },
        },
        "/api/dashboard": {
            get: {
                tags: ["Account"],
                summary: "Get activity totals and projects",
                operationId: "getDashboard",
                security: [{ clerkSession: [] }],
                responses: {
                    "200": {
                        description: "Summary for the signed-in user",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/DashboardSummary" } } },
                    },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                    "503": { $ref: "#/components/responses/NotConfigured" },
                },
            },
        },
        "/api/projects/{projectName}": {
            get: {
                tags: ["Account"],
                summary: "Get project activity details",
                operationId: "getProjectActivity",
                security: [{ clerkSession: [] }],
                parameters: [{
                        name: "projectName",
                        in: "path",
                        required: true,
                        description: "Exact opened editor workspace folder name, URL encoded",
                        schema: { type: "string", minLength: 1, maxLength: 120 },
                    }],
                responses: {
                    "200": {
                        description: "Project totals, activity mix, daily totals, and recent heartbeats",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/ProjectSummary" } } },
                    },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                    "404": { description: "No activity for the project" },
                },
            },
        },
        "/api/work-tokens": {
            get: {
                tags: ["Work Tokens"],
                summary: "List active Work Tokens",
                operationId: "listWorkTokens",
                security: [{ clerkSession: [] }],
                responses: {
                    "200": {
                        description: "Active token metadata; secrets are never returned",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["tokens"],
                                    properties: { tokens: { type: "array", items: { $ref: "#/components/schemas/WorkToken" } } },
                                },
                            },
                        },
                    },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                },
            },
            post: {
                tags: ["Work Tokens"],
                summary: "Create a Work Token",
                description: "The secret is returned once. Store it securely; only a SHA-256 hash is retained by the server. At most 20 active tokens are allowed per account.",
                operationId: "createWorkToken",
                security: [{ clerkSession: [] }],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["name"],
                                properties: { name: { type: "string", minLength: 1, maxLength: 80 } },
                            },
                        },
                    },
                },
                responses: {
                    "201": {
                        description: "Created token. Copy secret immediately.",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["token", "secret"],
                                    properties: {
                                        token: { $ref: "#/components/schemas/WorkToken" },
                                        secret: { type: "string", description: "Shown only once; use as a Bearer token." },
                                    },
                                },
                            },
                        },
                    },
                    "400": { $ref: "#/components/responses/BadRequest" },
                    "409": { description: "Active token limit reached" },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                },
            },
        },
        "/api/work-tokens/{id}": {
            delete: {
                tags: ["Work Tokens"],
                summary: "Revoke a Work Token",
                operationId: "revokeWorkToken",
                security: [{ clerkSession: [] }],
                parameters: [{
                        name: "id",
                        in: "path",
                        required: true,
                        schema: { type: "string", format: "uuid" },
                    }],
                responses: {
                    "204": { description: "Token revoked" },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                    "404": { description: "Active token not found for this account" },
                },
            },
        },
        "/api/integrations/hackclub": {
            get: {
                tags: ["Integrations"],
                summary: "Check Hack Club account link",
                operationId: "getHackClubConnection",
                security: [{ clerkSession: [] }],
                responses: {
                    "200": {
                        description: "Connection status for the signed-in user",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["connected", "account"],
                                    properties: {
                                        connected: { type: "boolean" },
                                        account: { oneOf: [{ $ref: "#/components/schemas/HackClubAccount" }, { type: "null" }] },
                                    },
                                },
                            },
                        },
                    },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                },
            },
            delete: {
                tags: ["Integrations"],
                summary: "Unlink Hack Club account",
                operationId: "unlinkHackClub",
                security: [{ clerkSession: [] }],
                responses: {
                    "204": { description: "Account link removed" },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                },
            },
        },
        "/api/integrations/github": {
            get: {
                tags: ["Integrations"],
                summary: "Check GitHub account link",
                operationId: "getGitHubConnection",
                security: [{ clerkSession: [] }],
                responses: {
                    "200": {
                        description: "Connection status for the signed-in user",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["connected", "account"],
                                    properties: {
                                        connected: { type: "boolean" },
                                        account: { oneOf: [{ $ref: "#/components/schemas/GitHubAccount" }, { type: "null" }] },
                                    },
                                },
                            },
                        },
                    },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                },
            },
            delete: {
                tags: ["Integrations"],
                summary: "Unlink GitHub account",
                operationId: "unlinkGitHub",
                security: [{ clerkSession: [] }],
                responses: {
                    "204": { description: "Account link removed" },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                },
            },
        },
        "/api/integrations/github/connect": {
            get: {
                tags: ["Integrations"],
                summary: "Start GitHub OAuth linking",
                description: "Redirects the signed-in browser through GitHub authorization with a single-use state value.",
                operationId: "connectGitHub",
                security: [{ clerkSession: [] }],
                responses: {
                    "302": { description: "Redirect to GitHub authorization" },
                    "401": { $ref: "#/components/responses/Unauthorized" },
                    "503": { $ref: "#/components/responses/NotConfigured" },
                },
            },
        },
        "/api/integrations/github/callback": {
            get: {
                tags: ["Integrations"],
                summary: "GitHub OAuth callback",
                description: "OAuth callback registered with GitHub. The account identity is stored; the provider access token is discarded.",
                operationId: "githubOAuthCallback",
                parameters: [
                    { name: "code", in: "query", required: true, schema: { type: "string" } },
                    { name: "state", in: "query", required: true, schema: { type: "string" } },
                ],
                responses: {
                    "302": { description: "Redirect back to the integrations page" },
                    "503": { $ref: "#/components/responses/NotConfigured" },
                },
            },
        },
        "/api/integrations/hackclub/connect": {
            get: {
                tags: ["Integrations"],
                summary: "Start Hack Club OAuth linking",
                description: "Redirects the signed-in browser through Hack Club authorization using OAuth state and PKCE.",
                operationId: "connectHackClub",
                security: [{ clerkSession: [] }],
                responses: { "302": { description: "Redirect to Hack Club authorization" }, "401": { $ref: "#/components/responses/Unauthorized" } },
            },
        },
        "/api/integrations/hackclub/callback": {
            get: {
                tags: ["Integrations"],
                summary: "Hack Club OAuth callback",
                description: "OAuth callback registered with Hack Club. Browser navigation only; the state is single-use and expires after ten minutes.",
                operationId: "hackClubOAuthCallback",
                parameters: [
                    { name: "code", in: "query", required: true, schema: { type: "string" } },
                    { name: "state", in: "query", required: true, schema: { type: "string" } },
                ],
                responses: { "302": { description: "Redirect back to the integrations page" }, "503": { $ref: "#/components/responses/NotConfigured" } },
            },
        },
    },
    components: {
        securitySchemes: {
            clerkSession: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT",
                description: "Clerk session token, e.g. getToken() from the Clerk React SDK.",
            },
            workToken: {
                type: "http",
                scheme: "bearer",
                description: "Work Token secret created from the signed-in Integrations page.",
            },
        },
        schemas: {
            HeartbeatInput: {
                type: "object",
                additionalProperties: false,
                required: ["heartbeatId", "projectName", "activity", "startedAt", "endedAt", "durationSeconds"],
                properties: {
                    heartbeatId: { type: "string", format: "uuid", description: "Client-generated idempotency key." },
                    projectName: {
                        type: "string",
                        minLength: 1,
                        maxLength: 120,
                        description: "Basename of the folder currently opened in the editor, not the full path.",
                    },
                    repositoryUrl: {
                        type: ["string", "null"],
                        maxLength: 500,
                        format: "uri",
                        description: "Optional HTTPS or SSH remote for this folder's GitHub repository.",
                    },
                    language: {
                        type: ["string", "null"],
                        minLength: 1,
                        maxLength: 60,
                        description: "Optional programming language detected by the editor client.",
                    },
                    editor: {
                        type: ["string", "null"],
                        minLength: 1,
                        maxLength: 80,
                        description: "Optional editor name, e.g. VS Code, Cursor, or Zed.",
                    },
                    operatingSystem: {
                        type: ["string", "null"],
                        minLength: 1,
                        maxLength: 80,
                        description: "Optional client operating system, e.g. macOS, Windows, or Linux.",
                    },
                    project: {
                        type: "string",
                        minLength: 1,
                        maxLength: 120,
                        deprecated: true,
                        description: "Legacy alias for projectName.",
                    },
                    activity: { type: "string", enum: ["hands_on", "ai_assisted", "reviewing", "testing", "other"] },
                    startedAt: { type: "string", format: "date-time" },
                    endedAt: { type: "string", format: "date-time" },
                    durationSeconds: { type: "integer", minimum: 1, maximum: 900 },
                    source: { type: "string", maxLength: 80 },
                },
            },
            HeartbeatResult: {
                type: "object",
                required: ["accepted", "duplicate"],
                properties: {
                    accepted: { type: "boolean" },
                    duplicate: { type: "boolean" },
                    id: { type: "string", format: "uuid" },
                },
            },
            WorkToken: {
                type: "object",
                required: ["id", "name", "token_prefix", "created_at", "last_used_at"],
                properties: {
                    id: { type: "string", format: "uuid" },
                    name: { type: "string" },
                    token_prefix: { type: "string" },
                    created_at: { type: "string", format: "date-time" },
                    last_used_at: { type: ["string", "null"], format: "date-time" },
                },
            },
            ActivityTotal: {
                type: "object",
                required: ["activity", "seconds"],
                properties: { activity: { type: "string" }, seconds: { type: "integer" } },
            },
            DashboardSummary: {
                type: "object",
                required: ["totalSeconds", "heartbeatCount", "projects", "activityTotals"],
                properties: {
                    totalSeconds: { type: "integer" },
                    heartbeatCount: { type: "integer" },
                    projects: {
                        type: "array",
                        items: {
                            type: "object",
                            required: ["project_name", "github_url", "total_seconds", "last_active"],
                            properties: {
                                project_name: { type: "string", description: "Basename of the opened editor folder." },
                                github_url: { type: ["string", "null"], format: "uri" },
                                total_seconds: { type: "integer" },
                                last_active: { type: "string", format: "date-time" },
                            },
                        },
                    },
                    activityTotals: { type: "array", items: { $ref: "#/components/schemas/ActivityTotal" } },
                },
            },
            ProjectSummary: {
                type: "object",
                required: ["projectName", "githubUrl", "totalSeconds", "heartbeatCount", "activityTotals", "dailyActivity", "recentHeartbeats"],
                properties: {
                    projectName: { type: "string" },
                    githubUrl: { type: ["string", "null"], format: "uri" },
                    totalSeconds: { type: "integer" },
                    heartbeatCount: { type: "integer" },
                    activityTotals: { type: "array", items: { $ref: "#/components/schemas/ActivityTotal" } },
                    dailyActivity: {
                        type: "array",
                        items: {
                            type: "object",
                            required: ["day", "seconds"],
                            properties: { day: { type: "string", format: "date" }, seconds: { type: "integer" } },
                        },
                    },
                    recentHeartbeats: { type: "array", items: { type: "object" } },
                },
            },
            PublicProfile: {
                type: "object",
                required: ["id", "name", "username", "avatarUrl", "totalSeconds", "projects", "languages", "editors", "operatingSystems", "dailyActivity"],
                properties: {
                    id: { type: "string" },
                    name: { type: "string" },
                    username: { type: "string" },
                    avatarUrl: { type: ["string", "null"], format: "uri" },
                    totalSeconds: { type: "integer" },
                    projects: {
                        type: "array",
                        items: {
                            type: "object",
                            required: ["project_name", "total_seconds", "github_url"],
                            properties: {
                                project_name: { type: "string" },
                                total_seconds: { type: "integer" },
                                github_url: { type: ["string", "null"], format: "uri" },
                            },
                        },
                    },
                    languages: {
                        type: "array",
                        items: {
                            type: "object",
                            required: ["language", "seconds"],
                            properties: { language: { type: "string" }, seconds: { type: "integer" } },
                        },
                    },
                    editors: {
                        type: "array",
                        items: {
                            type: "object",
                            required: ["editor", "seconds"],
                            properties: { editor: { type: "string" }, seconds: { type: "integer" } },
                        },
                    },
                    operatingSystems: {
                        type: "array",
                        items: {
                            type: "object",
                            required: ["operating_system", "seconds"],
                            properties: { operating_system: { type: "string" }, seconds: { type: "integer" } },
                        },
                    },
                    dailyActivity: {
                        type: "array",
                        description: "One UTC calendar-day total for each of the past 365 days, including days with no activity.",
                        items: {
                            type: "object",
                            required: ["day", "seconds"],
                            properties: {
                                day: { type: "string", format: "date" },
                                seconds: { type: "integer" },
                            },
                        },
                    },
                },
            },
            HackClubAccount: {
                type: "object",
                required: ["email", "display_name", "linked_at"],
                properties: {
                    email: { type: ["string", "null"], format: "email" },
                    display_name: { type: ["string", "null"] },
                    linked_at: { type: "string", format: "date-time" },
                },
            },
            GitHubAccount: {
                type: "object",
                required: ["login", "display_name", "avatar_url", "linked_at"],
                properties: {
                    login: { type: "string" },
                    display_name: { type: ["string", "null"] },
                    avatar_url: { type: ["string", "null"], format: "uri" },
                    linked_at: { type: "string", format: "date-time" },
                },
            },
            Error: {
                type: "object",
                required: ["error"],
                properties: {
                    error: { type: "string" },
                    issues: { type: "array", items: { type: "object" } },
                    missing: { type: "array", items: { type: "string" } },
                },
            },
        },
        responses: {
            BadRequest: {
                description: "Request validation failed",
                content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
            },
            Unauthorized: {
                description: "Missing or invalid credential",
                content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
            },
            RateLimited: {
                description: "Rate limit exceeded; try again after the rate limit window.",
                content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
            },
            NotConfigured: {
                description: "Required server configuration is missing",
                content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
            },
        },
    },
};
