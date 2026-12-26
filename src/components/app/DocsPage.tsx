import { ArrowRight, SquareArrowOutUpRight } from "lucide-react"
import { PageIntro } from "./shared"

export const DocsPage = () => (
  <div>
    <PageIntro
      eyebrow="Surfer Time · handbook"
      title="Docs"
      description="The essentials for setting up Surfer Time, linking your projects, and sending activity."
    />
    <div className="workspace-docs">
      <aside className="workspace-docs-sidebar">
        <p className="workspace-docs-group">Start here</p>
        <nav aria-label="Documentation sections">
          <a href="#overview" className="workspace-doc-link">Overview</a>
          <a href="#setup" className="workspace-doc-link">Quickstart</a>
        </nav>
        <p className="workspace-docs-group mt-6">Using Surfer Time</p>
        <nav>
          <a href="#projects" className="workspace-doc-link">Projects &amp; GitHub</a>
          <a href="#tokens" className="workspace-doc-link">Work Tokens</a>
          <a href="#privacy" className="workspace-doc-link">Privacy</a>
        </nav>
        <p className="workspace-docs-group mt-6">Reference</p>
        <nav>
          <a href="#api-reference" className="workspace-doc-link">API reference</a>
        </nav>
        <a href="/api/docs" target="_blank" rel="noreferrer" className="workspace-docs-sidebar-cta">
          Interactive API docs <SquareArrowOutUpRight className="size-3" />
        </a>
      </aside>

      <article className="workspace-docs-article">
        <div className="workspace-docs-breadcrumb">Guides <span>/</span> Overview</div>
        <section id="overview" className="workspace-doc-section">
          <p className="workspace-eyebrow">Surfer Time handbook</p>
          <h2 className="workspace-docs-title">A clearer view of your work.</h2>
          <p className="workspace-docs-lead">
            Surfer Time turns short editor activity signals into a private, useful record of where your time goes. It stores project names, timing, activity type, and optional repository links — never your source code.
          </p>
        </section>

        <section id="setup" className="workspace-doc-section">
          <p className="workspace-eyebrow">01 · Setup</p>
          <h3>Quickstart</h3>
          <ol className="workspace-docs-steps">
            <li><span>1</span><p>Sign in and create a Work Token in <strong>OAuth / Integrations</strong>. Copy it now; the secret is shown once.</p></li>
            <li><span>2</span><p>Configure your editor companion with the API origin and Work Token.</p></li>
            <li><span>3</span><p>Send a heartbeat every few minutes while the editor is active. The same heartbeat ID can be safely retried.</p></li>
          </ol>
        </section>

        <section id="projects" className="workspace-doc-section">
          <p className="workspace-eyebrow">02 · Projects</p>
          <h3>Project names &amp; GitHub remotes</h3>
          <p>
            A project is the basename of the folder currently opened in the editor — for example, <code>surfer-time</code>, not <code>/Users/you/code/surfer-time</code>. The editor integration should read the folder's Git remote locally and include it as <code>repositoryUrl</code>. Neon stores that GitHub URL with the signed-in user's project record.
          </p>
          <p>
            HTTPS remotes and standard <code>git@github.com:owner/repo.git</code> remotes are accepted. If no GitHub remote exists, omit the field. Linking a GitHub account under Integrations is separate and is not required to attach a public repository URL.
          </p>
        </section>

        <section id="tokens" className="workspace-doc-section">
          <p className="workspace-eyebrow">03 · Credentials</p>
          <h3>Work Tokens</h3>
          <p>
            A Work Token is a device credential for heartbeat uploads. Store it in your editor's secure secret storage; never commit it or put it in a browser bundle. The API stores only a SHA-256 hash. Revoke a token any time from Integrations.
          </p>
        </section>

        <section id="privacy" className="workspace-doc-section">
          <p className="workspace-eyebrow">04 · Privacy</p>
          <h3>Effort, not content</h3>
          <p>
            Heartbeats contain an idempotency ID, project folder name, activity category, start/end timestamps, duration, optional source, and optional GitHub remote. No source files, diffs, prompts, or editor contents are transmitted by this API.
          </p>
        </section>

        <section id="api-reference" className="workspace-doc-section">
          <p className="workspace-eyebrow">05 · API</p>
          <h3>Heartbeat endpoint</h3>
          <p>Authenticate with <code>Authorization: Bearer st_…</code>. Use ISO 8601 timestamps and a UUID for <code>heartbeatId</code>.</p>
          <pre className="workspace-docs-code"><code>{`curl -X POST /api/heartbeats \\
  -H 'Authorization: Bearer st_YOUR_WORK_TOKEN' \\
  -H 'Content-Type: application/json' \\
  -d '{
    "heartbeatId": "e78ca881-57f5-4ae3-873b-13248ee5cc0b",
    "projectName": "surfer-time",
    "repositoryUrl": "git@github.com:example/surfer-time.git",
    "activity": "hands_on",
    "startedAt": "2026-11-30T10:00:00.000Z",
    "endedAt": "2026-11-30T10:05:00.000Z",
    "durationSeconds": 300,
    "source": "vscode"
  }'`}</code></pre>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href="/api/docs" target="_blank" rel="noreferrer" className="workspace-button-primary">
              Open interactive docs <SquareArrowOutUpRight className="size-3.5" />
            </a>
            <a href="/api/openapi.json" target="_blank" rel="noreferrer" className="workspace-button-quiet">
              OpenAPI JSON <ArrowRight className="size-3.5" />
            </a>
          </div>
        </section>
      </article>

      <aside className="workspace-docs-toc">
        <p className="workspace-docs-group">On this page</p>
        <nav aria-label="On this page">
          {[
            ["overview", "Overview"],
            ["setup", "Quickstart"],
            ["projects", "Projects & GitHub"],
            ["tokens", "Work Tokens"],
            ["privacy", "Privacy"],
            ["api-reference", "API reference"],
          ].map(([id, title]) => <a key={id} href={`#${id}`}>{title}</a>)}
        </nav>
      </aside>
    </div>
  </div>
)
