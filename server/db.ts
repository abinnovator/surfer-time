import { neon } from "@neondatabase/serverless"

const connectionString = process.env.DATABASE_URL
const sql = connectionString ? neon(connectionString) : null

type DbValue = string | number | boolean | Date | null

export async function query<Row extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  params: DbValue[] = [],
): Promise<Row[]> {
  if (!sql) {
    throw new Error("DATABASE_URL is not configured")
  }
  return await sql.query(text, params) as Row[]
}

export async function ensureSchema() {
  if (!sql) return

  await sql`
    CREATE TABLE IF NOT EXISTS work_tokens (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      name text NOT NULL,
      token_hash text NOT NULL UNIQUE,
      token_prefix text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      last_used_at timestamptz,
      revoked_at timestamptz
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS heartbeats (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      heartbeat_id text NOT NULL,
      project text NOT NULL,
      project_name text NOT NULL,
      activity text NOT NULL,
      language text,
      editor text,
      operating_system text,
      started_at timestamptz NOT NULL,
      ended_at timestamptz NOT NULL,
      duration_seconds integer NOT NULL CHECK (duration_seconds BETWEEN 1 AND 900),
      source text,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (user_id, heartbeat_id)
    )
  `
  await sql`
    ALTER TABLE heartbeats ADD COLUMN IF NOT EXISTS project_name text
  `
  await sql`
    UPDATE heartbeats SET project_name = project WHERE project_name IS NULL
  `
  await sql`
    ALTER TABLE heartbeats ALTER COLUMN project_name SET NOT NULL
  `
  await sql`
    ALTER TABLE heartbeats ADD COLUMN IF NOT EXISTS language text
  `
  await sql`
    ALTER TABLE heartbeats ADD COLUMN IF NOT EXISTS editor text
  `
  await sql`
    ALTER TABLE heartbeats ADD COLUMN IF NOT EXISTS operating_system text
  `
  await sql`
    CREATE TABLE IF NOT EXISTS tracked_projects (
      user_id text NOT NULL,
      project_name text NOT NULL,
      github_url text,
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, project_name)
    )
  `
  await sql`
    INSERT INTO tracked_projects (user_id, project_name)
    SELECT DISTINCT user_id, project_name FROM heartbeats
    ON CONFLICT (user_id, project_name) DO NOTHING
  `
  await sql`
    CREATE INDEX IF NOT EXISTS heartbeats_user_started_idx
    ON heartbeats (user_id, started_at DESC)
  `
  await sql`
    CREATE TABLE IF NOT EXISTS github_accounts (
      user_id text PRIMARY KEY,
      provider_user_id text NOT NULL UNIQUE,
      login text NOT NULL,
      display_name text,
      avatar_url text,
      linked_at timestamptz NOT NULL DEFAULT now()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS hackclub_accounts (
      user_id text PRIMARY KEY,
      provider_user_id text NOT NULL UNIQUE,
      email text,
      display_name text,
      linked_at timestamptz NOT NULL DEFAULT now()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS oauth_states (
      state_hash text PRIMARY KEY,
      user_id text NOT NULL,
      code_verifier text NOT NULL,
      expires_at timestamptz NOT NULL
    )
  `
}
