import { SignInButton, UserButton, useAuth, useSession, useSessionList, useUser } from "@clerk/react"
import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from "react"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  Code2,
  Copy,
  FileText,
  Home,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Sparkles,
  SquareArrowOutUpRight,
  Timer,
  Trash2,
  Unplug,
  Zap,
} from "lucide-react"

const EffortDoughnut = lazy(() => import("./EffortDoughnut"))

type Navigate = (path: string) => void

const navigation = [
  { path: "/app", label: "Home", icon: Home },
  { path: "/app/projects", label: "Projects", icon: Code2 },
  { path: "/app/docs", label: "Docs", icon: FileText },
  { path: "/app/settings", label: "Settings", icon: Settings },
  { path: "/app/integrations", label: "OAuth", icon: Unplug },
]

type ProjectView = {
  slug: string
  name: string
  time: string
  today: string
  activity: string
  color: string
  githubUrl?: string | null
}

const projects: ProjectView[] = [
  { slug: "surfer-time", name: "Surfer Time", time: "86h 24m", today: "3h 18m", activity: "Active today", color: "var(--phosphor)" },
  { slug: "harbor-cli", name: "Harbor CLI", time: "64h 08m", today: "1h 42m", activity: "Active today", color: "var(--copper)" },
  { slug: "field-notes", name: "Field Notes", time: "42h 51m", today: "—", activity: "Last active 4 days ago", color: "var(--amber)" },
  { slug: "open-source", name: "Open source", time: "24h 47m", today: "—", activity: "Last active 1 week ago", color: "#819b83" },
]

const activityRows = [
  { label: "Hands-on", value: "4h 12m", amount: 72, color: "var(--phosphor)" },
  { label: "AI-assisted", value: "1h 48m", amount: 42, color: "var(--copper)" },
  { label: "Reviewing", value: "52m", amount: 22, color: "var(--amber)" },
  { label: "Testing", value: "41m", amount: 17, color: "#819b83" },
]

const weekActivity = [
  { day: "Mon", hours: [46, 28, 16, 10] },
  { day: "Tue", hours: [61, 17, 14, 8] },
  { day: "Wed", hours: [39, 31, 18, 12] },
  { day: "Thu", hours: [72, 15, 8, 5] },
  { day: "Fri", hours: [52, 23, 15, 10] },
  { day: "Sat", hours: [28, 22, 32, 18] },
  { day: "Sun", hours: [43, 26, 19, 12] },
]

type ApiProject = {
  project_name: string
  github_url: string | null
  total_seconds: number
  last_active: string
}

type DashboardSummary = {
  totalSeconds: number
  heartbeatCount: number
  projects: ApiProject[]
  activityTotals: { activity: string; seconds: number }[]
}

type DashboardState = {
  data: DashboardSummary | null
  loading: boolean
  error: string
}

function useDashboardSummary(getAuthToken?: () => Promise<string | null>): DashboardState {
  const [data, setData] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(Boolean(getAuthToken))
  const [error, setError] = useState("")

  useEffect(() => {
    if (!getAuthToken) return
    let active = true
    void (async () => {
      try {
        const token = await getAuthToken()
        const response = await fetch("/api/dashboard", {
          headers: token ? { authorization: `Bearer ${token}` } : {},
        })
        const result = await response.json() as DashboardSummary & { error?: string; missing?: string[] }
        if (!response.ok) {
          const missing = result.missing?.length ? ` Missing: ${result.missing.join(", ")}.` : ""
          throw new Error(`${result.error ?? "Could not load dashboard activity."}${missing}`)
        }
        if (active) setData(result)
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : "Could not load dashboard activity.")
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [getAuthToken])

  return { data, loading, error }
}

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${hours}h ${minutes.toString().padStart(2, "0")}m`
}

function projectFromApi(project: ApiProject) {
  const lastActive = new Date(project.last_active)
  const isToday = lastActive.toDateString() === new Date().toDateString()
  return {
    slug: project.project_name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name: project.project_name,
    githubUrl: project.github_url,
    time: formatDuration(project.total_seconds),
    today: isToday ? "today" : "—",
    activity: isToday ? "Active today" : `Last active ${lastActive.toLocaleDateString()}`,
    color: "var(--phosphor)",
  }
}

function isActivePath(pathname: string, path: string) {
  return path === "/app" ? pathname === path : pathname.startsWith(path)
}

function AppLink({
  href,
  onNavigate,
  children,
  className,
  ariaLabel,
}: {
  href: string
  onNavigate: Navigate
  children: React.ReactNode
  className?: string
  ariaLabel?: string
}) {
  return (
    <a
      href={href}
      className={className}
      aria-label={ariaLabel}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onNavigate(href)
      }}
    >
      {children}
    </a>
  )
}

function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode
  className?: string
}) {
  return <section className={`workspace-panel ${className}`}>{children}</section>
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="workspace-eyebrow">{children}</p>
}

function PageIntro({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="workspace-title mt-2">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-paper/65">{description}</p>}
      </div>
      {action}
    </div>
  )
}

function BottomNav({
  pathname,
  onNavigate,
}: {
  pathname: string
  onNavigate: Navigate
}) {
  return (
    <nav aria-label="Main navigation" className="workspace-nav">
      {navigation.map(({ path, label, icon: Icon }) => {
        const active = isActivePath(pathname, path)
        return (
          <AppLink
            key={path}
            href={path}
            onNavigate={onNavigate}
            ariaLabel={label}
            className={`workspace-nav-link${active ? " is-active" : ""}`}
          >
            <Icon className="size-4 sm:hidden" aria-hidden="true" />
            <span className="hidden sm:inline">{label}</span>
          </AppLink>
        )
      })}
    </nav>
  )
}

export function DashboardApp({
  pathname,
  onNavigate,
  authEnabled,
}: {
  pathname: string
  onNavigate: Navigate
  authEnabled: boolean
}) {
  if (!authEnabled) {
    return <DashboardWorkspace pathname={pathname} onNavigate={onNavigate} isDemo />
  }
  return <ClerkDashboard pathname={pathname} onNavigate={onNavigate} />
}

function ClerkDashboard({
  pathname,
  onNavigate,
}: {
  pathname: string
  onNavigate: Navigate
}) {
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const getAuthToken = useCallback(() => getToken(), [getToken])

  if (!isLoaded) {
    return <WorkspaceGate><LoaderCircle className="size-5 animate-spin text-phosphor" /></WorkspaceGate>
  }
  if (!isSignedIn) {
    return (
      <WorkspaceGate>
        <p className="workspace-eyebrow">Your work, in perspective</p>
        <h1 className="workspace-title mt-3">Welcome aboard.</h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-paper/60">
          Sign in to open your private Surfer Time workspace.
        </p>
        <SignInButton mode="modal" fallbackRedirectUrl="/app">
          <button type="button" className="workspace-button-primary mt-6">Sign in</button>
        </SignInButton>
      </WorkspaceGate>
    )
  }
  return (
    <DashboardWorkspace
      pathname={pathname}
      onNavigate={onNavigate}
      isDemo={false}
      getAuthToken={getAuthToken}
    />
  )
}

function WorkspaceGate({ children }: { children: React.ReactNode }) {
  return (
    <div className="workspace-page min-h-svh bg-[#070707] p-2 sm:p-3 md:p-4">
      <div className="workspace-frame flex min-h-[calc(100svh-1rem)] items-center justify-center rounded-[1.25rem] bg-[#191819] p-6 sm:min-h-[calc(100svh-1.5rem)] sm:rounded-[1.6rem] md:rounded-[2rem]">
        <div className="flex flex-col items-center text-center">{children}</div>
      </div>
    </div>
  )
}

function DashboardWorkspace({
  pathname,
  onNavigate,
  isDemo,
  getAuthToken,
}: {
  pathname: string
  onNavigate: Navigate
  isDemo: boolean
  getAuthToken?: () => Promise<string | null>
}) {
  const dashboard = useDashboardSummary(getAuthToken)
  const [connected, setConnected] = useState<Record<string, boolean>>({
    GitHub: true,
    "Hack Club": false,
    Google: false,
    "VS Code": true,
    Cursor: false,
  })

  const route = pathname.replace(/^\/app\/?/, "")
  const [section, slug] = route.split("/")
  const project = isDemo
    ? projects.find((item) => item.slug === slug)
    : dashboard.data?.projects.map(projectFromApi).find((item) => item.slug === slug)

  function toggleConnection(name: string) {
    setConnected((current) => ({ ...current, [name]: !current[name] }))
  }

  return (
    <div className="workspace-page min-h-svh bg-[#070707] p-2 sm:p-3 md:p-4">
      <div className="workspace-frame relative mx-auto min-h-[calc(100svh-2rem)] max-w-[1800px] rounded-[1.25rem] bg-[#191819] px-5 pb-28 pt-5 sm:min-h-[calc(100svh-2.5rem)] sm:rounded-[1.6rem] sm:px-8 sm:pb-32 sm:pt-7 md:min-h-[calc(100svh-3rem)] md:rounded-[2rem] md:px-12 md:pt-10">
        <div className="mb-10 flex items-center justify-between border-b border-white/10 pb-4">
          <AppLink
            href="/app"
            onNavigate={onNavigate}
            className="flex items-center gap-2 text-sm text-paper/90"
          >
            <span className="grid size-6 place-items-center rounded-md bg-plum">
              <span className="size-2 rounded-[2px] bg-phosphor" />
            </span>
            <span className="font-display text-xl">Surfer Time</span>
          </AppLink>
          {isDemo ? (
            <div className="rounded-full border border-amber/25 bg-amber/5 px-3 py-1.5 text-right">
              <p className="font-mono text-[9px] tracking-wider text-amber uppercase">Demo data</p>
              <p className="mt-0.5 text-[9px] text-paper/45">Set Clerk publishable key, then restart Vite</p>
            </div>
          ) : <UserButton />}
        </div>

        <main className="mx-auto max-w-[1320px]">
          {section === "" && <HomePage onNavigate={onNavigate} isDemo={isDemo} dashboard={dashboard} />}
          {section === "projects" && !slug && (
            <ProjectsPage onNavigate={onNavigate} isDemo={isDemo} dashboard={dashboard} />
          )}
          {section === "projects" && slug && project && (
            <ProjectDetail
              project={project}
              onNavigate={onNavigate}
              isDemo={isDemo}
              getAuthToken={getAuthToken}
            />
          )}
          {section === "docs" && <DocsPage />}
          {section === "settings" && <SettingsPage isDemo={isDemo} />}
          {section === "integrations" && (
            <IntegrationsPage
              connected={connected}
              onToggle={toggleConnection}
              isDemo={isDemo}
              getAuthToken={getAuthToken}
            />
          )}
          {!["", "projects", "docs", "settings", "integrations"].includes(section) && (
            <NotFound onNavigate={onNavigate} />
          )}
          {section === "projects" && slug && !project && (isDemo || !dashboard.loading) && (
            <NotFound onNavigate={onNavigate} />
          )}
        </main>
        <BottomNav pathname={pathname} onNavigate={onNavigate} />
      </div>
    </div>
  )
}

function HomePage({
  onNavigate,
  isDemo,
  dashboard,
}: {
  onNavigate: Navigate
  isDemo: boolean
  dashboard: DashboardState
}) {
  const displayedProjects = isDemo
    ? projects.slice(0, 4)
    : dashboard.data?.projects.map(projectFromApi) ?? []

  return (
    <div>
      <PageIntro
        eyebrow="Your work, in perspective"
        title="Welcome back."
        description={isDemo
          ? "218h 10m total time logged"
          : dashboard.data
            ? `${formatDuration(dashboard.data.totalSeconds)} total time logged`
            : dashboard.loading
              ? "Loading your tracked time…"
              : "Your private activity summary"}
        action={<span className="font-mono text-[10px] tracking-wider text-paper/45">{isDemo ? "SAMPLE ACCOUNT" : "YOUR ACCOUNT"} · {dashboard.data?.heartbeatCount ?? 0} HEARTBEATS</span>}
      />

      <div className="grid gap-3 lg:grid-cols-[1.7fr_0.9fr]">
        <ActivityPanel isDemo={isDemo} dashboard={dashboard.data} error={dashboard.error} loading={dashboard.loading} />
        <FocusPanel />
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <Eyebrow>Where the hours go</Eyebrow>
            <h2 className="workspace-section-title mt-1">Projects</h2>
          </div>
          <AppLink
            href="/app/projects"
            onNavigate={onNavigate}
            className="workspace-text-link"
          >
            All projects <ArrowRight className="size-3.5" />
          </AppLink>
        </div>
        <div className="grid gap-x-8 sm:grid-cols-2">
          {displayedProjects.slice(0, 4).map((project) => (
            <ProjectRow
              key={project.slug}
              project={project}
              onNavigate={onNavigate}
            />
          ))}
          {!isDemo && !dashboard.loading && !dashboard.error && displayedProjects.length === 0 && (
            <p className="col-span-2 py-6 text-sm text-paper/55">No project activity yet. Send your first heartbeat with a Work Token from Integrations.</p>
          )}
          {dashboard.error && !isDemo && <p role="alert" className="col-span-2 py-4 text-xs text-[#e18b76]">{dashboard.error}</p>}
        </div>
      </section>
    </div>
  )
}

function ActivityPanel({
  isDemo,
  dashboard,
  error,
  loading,
}: {
  isDemo: boolean
  dashboard: DashboardSummary | null
  error: string
  loading: boolean
}) {
  const rows = isDemo
    ? activityRows
    : (dashboard?.activityTotals ?? []).map((item) => ({
        label: item.activity.replaceAll("_", " "),
        value: formatDuration(item.seconds),
        amount: 0,
        color: item.activity === "hands_on" ? "var(--phosphor)" : item.activity === "ai_assisted" ? "var(--copper)" : item.activity === "reviewing" ? "var(--amber)" : "#819b83",
      }))

  return (
    <Panel className="min-h-[350px] p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Eyebrow>{isDemo ? "This week · sample" : "All recorded time"}</Eyebrow>
          <h2 className="workspace-section-title mt-1">{isDemo ? "A week of making" : "A record of effort"}</h2>
        </div>
        <span className="workspace-select">
          Last 7 days <ChevronDown className="size-3.5" />
        </span>
      </div>

      <div className="mt-7 grid grid-cols-[1fr_auto] items-end gap-6">
        <div>
          <p className="font-display text-5xl leading-none text-paper sm:text-6xl">
            {isDemo ? "32h 46m" : dashboard ? formatDuration(dashboard.totalSeconds) : loading ? "…" : "0h 00m"}
          </p>
          <p className="mt-2 text-xs text-paper/55">
            {isDemo ? <>across 7 days <span className="ml-1 text-phosphor">+8% from last week</span></> : `${dashboard?.heartbeatCount ?? 0} recorded heartbeats`}
          </p>
        </div>
        <div className="hidden gap-3 text-[10px] text-paper/55 sm:flex">
          <span><i className="mr-1 inline-block size-1.5 rounded-full bg-phosphor" />Hands-on</span>
          <span><i className="mr-1 inline-block size-1.5 rounded-full bg-copper" />AI-assisted</span>
        </div>
      </div>

      {isDemo ? <div className="mt-6 grid h-[115px] grid-cols-7 gap-3 border-b border-white/10 sm:h-[145px] sm:gap-5">
        {weekActivity.map((item) => (
          <div key={item.day} className="flex h-full flex-col items-center justify-end gap-2">
            <div className="flex h-full w-full max-w-9 items-end overflow-hidden rounded-t-[5px] bg-background/35">
              <div className="flex w-full flex-col-reverse" style={{ height: `${item.hours.reduce((a, b) => a + b, 0)}%` }}>
                {item.hours.map((value, index) => (
                  <span
                    key={`${item.day}-${index}`}
                    className="block min-h-1 w-full"
                    style={{
                      height: `${value}%`,
                      backgroundColor: ["var(--phosphor)", "var(--copper)", "var(--amber)", "#819b83"][index],
                    }}
                  />
                ))}
              </div>
            </div>
            <span className="pb-2 font-mono text-[9px] text-paper/45">{item.day}</span>
          </div>
        ))}
      </div> : (
        <div className="mt-6 flex min-h-[115px] items-center justify-center border-y border-white/10 text-center text-xs text-paper/45">
          {loading ? "Gathering your activity…" : error ? "Activity data is temporarily unavailable." : dashboard?.activityTotals.length ? "Your recorded activity breakdown" : "No recorded activity yet"}
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-2">
            <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
            <span className="text-[11px] text-paper/60">{row.label}</span>
            <span className="ml-auto font-mono text-[10px] text-paper/80">{row.value}</span>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function FocusPanel() {
  const [secondsLeft, setSecondsLeft] = useState(25 * 60)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running) return
    const timerId = window.setInterval(() => {
      setSecondsLeft((seconds) => {
        if (seconds <= 1) {
          setRunning(false)
          return 0
        }
        return seconds - 1
      })
    }, 1000)
    return () => window.clearInterval(timerId)
  }, [running])

  const minutes = Math.floor(secondsLeft / 60).toString().padStart(2, "0")
  const seconds = (secondsLeft % 60).toString().padStart(2, "0")

  return (
    <Panel className="flex min-h-[350px] flex-col items-center justify-center px-6 py-7 text-center">
      <div className="mb-4 flex size-9 items-center justify-center rounded-full bg-phosphor/10 text-phosphor">
        <Timer className="size-4" />
      </div>
      <Eyebrow>Make room for focus</Eyebrow>
      <h2 className="workspace-section-title mt-1">A little at a time.</h2>
      <div className="my-7 font-display text-6xl tabular-nums tracking-tight text-paper">
        {minutes}<span className="text-paper/35">:</span>{seconds}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="workspace-button-primary"
          onClick={() => setRunning((value) => !value)}
        >
          {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          {running ? "Pause" : "Start focus"}
        </button>
        <button
          type="button"
          className="workspace-icon-button"
          onClick={() => {
            setRunning(false)
            setSecondsLeft(25 * 60)
          }}
          aria-label="Reset focus timer"
        >
          <RotateCcw className="size-4" />
        </button>
      </div>
      <p className="mt-4 text-[11px] text-paper/45">25 minute session · timer stays on this device</p>
    </Panel>
  )
}

function ProjectRow({
  project,
  onNavigate,
}: {
  project: ProjectView
  onNavigate: Navigate
}) {
  return (
    <AppLink
      href={`/app/projects/${project.slug}`}
      onNavigate={onNavigate}
      className="group flex items-center justify-between gap-4 border-b border-white/10 py-4 transition-colors hover:border-phosphor/30"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: project.color }} />
        <div className="min-w-0">
          <p className="truncate text-sm text-paper/90">{project.name}</p>
          <p className="mt-1 text-[10px] text-paper/45">{project.activity}</p>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-mono text-xs text-paper/85">{project.time}</p>
        <p className="mt-1 text-[10px] text-paper/45">total</p>
      </div>
    </AppLink>
  )
}

function ProjectsPage({
  onNavigate,
  isDemo,
  dashboard,
}: {
  onNavigate: Navigate
  isDemo: boolean
  dashboard: DashboardState
}) {
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("All projects")
  const availableProjects = isDemo
    ? projects
    : dashboard.data?.projects.map(projectFromApi) ?? []
  const filtered = availableProjects.filter((project) => {
    const matchesQuery = project.name.toLowerCase().includes(query.toLowerCase())
    const matchesActivity = filter !== "Active today" || project.today !== "—"
    return matchesQuery && matchesActivity
  })

  return (
    <div>
      <PageIntro
        eyebrow="Your work, in perspective"
        title="Projects"
        description={isDemo
          ? "Time grouped by the work you care about. All figures below are sample data."
          : "Time grouped by project from your recorded heartbeat activity."}
        action={
          <div className="font-display text-right">
            <span className="block text-3xl text-paper">
              {isDemo
                ? "218h 10m"
                : dashboard.data
                  ? formatDuration(dashboard.data.totalSeconds)
                  : dashboard.loading
                    ? "…"
                    : "0h 00m"}
            </span>
            <span className="text-[10px] text-paper/45">TOTAL TRACKED</span>
          </div>
        }
      />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <label className="workspace-search flex-1">
          <Search className="size-4 shrink-0 text-paper/40" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a project"
            aria-label="Search projects"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="text-[10px] text-paper/50">
              Clear
            </button>
          )}
        </label>
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="workspace-select min-h-11"
          aria-label="Filter projects"
        >
          <option>All projects</option>
          <option>Active today</option>
        </select>
      </div>
      <Panel className="px-5 py-2 sm:px-7">
        <div className="grid grid-cols-[1fr_auto] border-b border-white/10 py-3 font-mono text-[9px] tracking-wider text-paper/40 uppercase">
          <span>Project</span><span className="text-right">Time logged</span>
        </div>
        {dashboard.error && !isDemo ? (
          <p role="alert" className="py-8 text-sm text-[#e18b76]">{dashboard.error}</p>
        ) : dashboard.loading && !isDemo ? (
          <p className="py-8 text-sm text-paper/50">Loading projects…</p>
        ) : filtered.length ? (
          filtered.map((project) => (
            <ProjectRow key={project.slug} project={project} onNavigate={onNavigate} />
          ))
        ) : (
          <div className="py-16 text-center">
            <Search className="mx-auto size-5 text-paper/35" />
            <p className="mt-3 font-display text-2xl text-paper/85">Nothing in the lineup.</p>
            <p className="mt-1 text-sm text-paper/50">
              {isDemo ? "Try another search or switch the activity filter." : "Send a heartbeat with a Work Token to start a project record."}
            </p>
          </div>
        )}
      </Panel>
    </div>
  )
}

function ProjectDetail({
  project,
  onNavigate,
  isDemo,
  getAuthToken,
}: {
  project: ProjectView
  onNavigate: Navigate
  isDemo: boolean
  getAuthToken?: () => Promise<string | null>
}) {
  const [detail, setDetail] = useState<{
    totalSeconds: number
    heartbeatCount: number
    githubUrl: string | null
    activityTotals: { activity: string; seconds: number }[]
    dailyActivity: { day: string; seconds: number }[]
    recentHeartbeats: { id: string; activity: string; started_at: string; duration_seconds: number; source: string | null }[]
  } | null>(null)
  const [loading, setLoading] = useState(!isDemo)
  const [error, setError] = useState("")
  const [referenceDate] = useState(() => new Date())
  const demoSessions = [
    { time: "Today · 10:14", label: "Feature development", kind: "Hands-on", duration: project.today },
    { time: "Yesterday · 16:42", label: "Test suite and cleanup", kind: "Testing", duration: "1h 08m" },
    { time: "Yesterday · 14:10", label: "Reviewing a patch", kind: "Reviewing", duration: "42m" },
    { time: "Mon · 09:31", label: "Implementation session", kind: "AI-assisted", duration: "2h 16m" },
  ]

  useEffect(() => {
    if (isDemo || !getAuthToken) return
    let active = true
    setDetail(null)
    setLoading(true)
    setError("")
    void (async () => {
      try {
        const token = await getAuthToken()
        const response = await fetch(`/api/projects/${encodeURIComponent(project.name)}`, {
          headers: token ? { authorization: `Bearer ${token}` } : {},
        })
        const result = await response.json() as typeof detail & { error?: string }
        if (!response.ok) throw new Error(result.error ?? "Could not load project activity.")
        if (active && result) setDetail(result)
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : "Could not load project activity.")
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [getAuthToken, isDemo, project.name])

  const activity = isDemo
    ? activityRows.map((row) => ({ ...row, seconds: 0 }))
    : (detail?.activityTotals ?? []).map((row, index) => ({
        label: row.activity.replaceAll("_", " "),
        value: formatDuration(row.seconds),
        seconds: row.seconds,
        amount: 0,
        color: ["var(--phosphor)", "var(--copper)", "var(--amber)", "#819b83"][index % 4],
      }))
  const dailyRows = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(referenceDate.getTime() - (6 - index) * 24 * 60 * 60 * 1000)
    const day = date.toISOString().slice(0, 10)
    return {
      day: date.toLocaleDateString(undefined, { weekday: "short" }),
      seconds: detail?.dailyActivity.find((entry) => entry.day === day)?.seconds ?? 0,
    }
  })
  const maxDailySeconds = Math.max(1, ...dailyRows.map((row) => row.seconds))
  const chartRows = isDemo
    ? weekActivity.map((item) => ({ day: item.day, seconds: item.hours.reduce((sum, hours) => sum + hours, 0) }))
    : dailyRows
  const recentRows = isDemo
    ? demoSessions.map((session) => ({
        key: session.time,
        label: session.label,
        when: session.time,
        kind: session.kind,
        duration: session.duration,
      }))
    : (detail?.recentHeartbeats ?? []).map((session) => ({
        key: session.id,
        label: session.source || session.activity.replaceAll("_", " "),
        when: new Date(session.started_at).toLocaleString(),
        kind: session.activity.replaceAll("_", " "),
        duration: formatDuration(session.duration_seconds),
      }))

  return (
    <div>
      <AppLink
        href="/app/projects"
        onNavigate={onNavigate}
        className="workspace-text-link mb-7"
      >
        <ArrowLeft className="size-3.5" /> All projects
      </AppLink>
      <PageIntro
        eyebrow={isDemo ? "Project detail · sample data" : "Project detail · your activity"}
        title={project.name}
        description={isDemo
          ? project.activity
          : loading
            ? "Loading recent activity…"
            : `${formatDuration(detail?.totalSeconds ?? 0)} logged across ${detail?.heartbeatCount ?? 0} heartbeats`}
        action={
          <div className="font-display text-right">
            <span className="block text-3xl text-paper">{project.time}</span>
            <span className="text-[10px] text-paper/45">TOTAL TRACKED</span>
          </div>
        }
      />
      {(detail?.githubUrl ?? project.githubUrl) && (
        <a
          href={detail?.githubUrl ?? project.githubUrl ?? undefined}
          target="_blank"
          rel="noreferrer"
          className="workspace-text-link mb-6"
        >
          <Code2 className="size-3.5" /> Open GitHub repository
          <SquareArrowOutUpRight className="size-3" />
        </a>
      )}
      <div className="grid gap-3 lg:grid-cols-[1.2fr_0.8fr]">
        <Panel className="p-5 sm:p-7">
          <Eyebrow>Activity by day</Eyebrow>
          <h2 className="workspace-section-title mt-1">Effort, over time</h2>
          <div className="mt-7 flex h-40 items-end justify-between gap-3 border-b border-white/10">
            {chartRows.map((day, index) => (
              <div key={day.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <div
                  className="w-full max-w-10 rounded-t-sm bg-phosphor/70 transition-colors hover:bg-phosphor"
                  style={{
                    height: `${isDemo
                      ? 25 + ((index * 19 + 27) % 70)
                      : day.seconds
                        ? Math.max(4, day.seconds / maxDailySeconds * 100)
                        : 0}%`,
                  }}
                  title={`${day.day} activity`}
                />
                <span className="pb-2 font-mono text-[9px] text-paper/45">{day.day}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel className="p-5 sm:p-7">
          <Eyebrow>Effort mix</Eyebrow>
          <h2 className="workspace-section-title mt-1">How it came together</h2>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            {activity.length > 0 && (
              <div className="relative h-36 w-36 shrink-0" role="img" aria-label="Effort mix doughnut chart">
                <Suspense fallback={<div className="h-full w-full animate-pulse rounded-full bg-white/5" />}>
                  <EffortDoughnut
                    isDemo={isDemo}
                    activity={activity.map((row) => ({ label: row.label, seconds: row.seconds }))}
                  />
                </Suspense>
              </div>
            )}
            <div className="min-w-[155px] flex-1 space-y-3">
              {activity.map((row) => (
                <div key={row.label} className="flex items-center gap-2">
                  <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
                  <span className="text-xs capitalize text-paper/70">{row.label}</span>
                  <span className="ml-auto font-mono text-[10px] text-paper/70">
                    {isDemo ? row.value : formatDuration(row.seconds)}
                  </span>
                </div>
              ))}
              {!isDemo && !loading && !error && !activity.length && (
                <p className="text-xs text-paper/45">No activity breakdown yet.</p>
              )}
              {loading && <p className="text-xs text-paper/45">Loading effort mix…</p>}
            </div>
          </div>
        </Panel>
      </div>
      <section className="mt-9">
        <Eyebrow>Recent sessions</Eyebrow>
        <h2 className="workspace-section-title mt-1">A little more detail</h2>
        <Panel className="mt-4 divide-y divide-white/10 px-5 sm:px-7">
          {error && <p role="alert" className="py-5 text-xs text-[#e18b76]">{error}</p>}
          {loading && <p className="py-5 text-xs text-paper/50">Loading sessions…</p>}
          {recentRows.map((session) => (
            <div key={session.key} className="grid grid-cols-[1fr_auto] items-center gap-4 py-4 sm:grid-cols-[1fr_1fr_auto]">
              <div>
                <p className="text-sm text-paper/85">{session.label}</p>
                <p className="mt-1 font-mono text-[10px] text-paper/45">{session.when}</p>
              </div>
              <span className="hidden text-xs text-paper/55 sm:block">{session.kind}</span>
              <span className="font-mono text-xs text-paper/75">{session.duration}</span>
            </div>
          ))}
          {!isDemo && !loading && !error && !recentRows.length && (
            <p className="py-5 text-xs text-paper/50">No sessions recorded for this project yet.</p>
          )}
        </Panel>
      </section>
    </div>
  )
}

function DocsPage() {
  return (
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
}

function SettingsPage({ isDemo }: { isDemo: boolean }) {
  return isDemo ? <DemoSettingsPage /> : <AccountSettingsPage />
}

function AccountSettingsPage() {
  const { isLoaded: userLoaded, user } = useUser()
  const { isLoaded: sessionsLoaded, sessions } = useSessionList()
  const { session: currentSession } = useSession()
  const [name, setName] = useState("")
  const [privacy, setPrivacy] = useState({ sync: false, idle: true, analytics: false })
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!user) return
    setName(user.fullName ?? "")
    const stored = user.unsafeMetadata.surferTimePreferences
    if (typeof stored === "object" && stored !== null) {
      const saved = stored as Record<string, unknown>
      setPrivacy({
        sync: saved.sync === true,
        idle: saved.idle !== false,
        analytics: saved.analytics === true,
      })
    }
  }, [user])

  if (!userLoaded || !user) {
    return <p className="py-12 text-center text-sm text-paper/55">Loading account settings…</p>
  }
  const currentUser = user
  const currentSessions = sessions ?? []

  async function saveProfile(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError("")
    setStatus("")
    const [firstName = "", ...rest] = name.trim().split(/\s+/)
    try {
      await currentUser.update({ firstName: firstName || null, lastName: rest.join(" ") || null })
      setStatus("Profile updated.")
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not update your profile.")
    } finally {
      setSaving(false)
    }
  }

  async function savePreferences() {
    setSaving(true)
    setError("")
    setStatus("")
    try {
      await currentUser.updateMetadata({ unsafeMetadata: { surferTimePreferences: privacy } })
      setStatus("Preferences saved to your account.")
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your preferences.")
    } finally {
      setSaving(false)
    }
  }

  async function revokeSession(id: string) {
    if (!window.confirm("Revoke this session? The device will need to sign in again.")) return
    setError("")
    setStatus("")
    try {
      await currentSessions.find((item) => item.id === id)?.remove()
      setStatus("Session revoked.")
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : "Could not revoke this session.")
    }
  }

  return (
    <div>
      <PageIntro
        eyebrow="Your account"
        title="Settings"
        description="Profile and active sessions are managed by Clerk. Preference choices are saved to your Clerk user profile; the related product features are not enabled yet."
      />
      {error && <p role="alert" className="mb-4 text-sm text-[#e18b76]">{error}</p>}
      {status && <p role="status" className="mb-4 text-sm text-phosphor">{status}</p>}
      <div className="grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
        <Panel className="p-5 sm:p-7">
          <Eyebrow>Profile · Clerk</Eyebrow>
          <h2 className="workspace-section-title mt-1">A few details</h2>
          <form onSubmit={saveProfile} className="mt-6 space-y-4">
            <label className="workspace-field-label">
              Display name
              <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
            </label>
            <label className="workspace-field-label">
              Primary email
              <input value={user.primaryEmailAddress?.emailAddress ?? "No primary email"} readOnly />
            </label>
            <div className="flex items-center gap-3 pt-1">
              <button type="submit" disabled={saving} className="workspace-button-primary disabled:opacity-50">
                {saving && <LoaderCircle className="size-3.5 animate-spin" />}
                Save profile
              </button>
            </div>
          </form>
        </Panel>
        <Panel className="p-5 sm:p-7">
          <Eyebrow>Preference choices · Clerk metadata</Eyebrow>
          <h2 className="workspace-section-title mt-1">Privacy, your way</h2>
          <div className="mt-5 divide-y divide-white/10">
            {[
              { key: "sync" as const, label: "Cloud sync", detail: "Preference only; sync is not enabled yet." },
              { key: "idle" as const, label: "Pause when idle", detail: "Preference only; automatic idle detection is not enabled." },
              { key: "analytics" as const, label: "Anonymous diagnostics", detail: "Preference only; diagnostics are not collected." },
            ].map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center justify-between gap-4 py-4">
                <span>
                  <span className="block text-sm text-paper/85">{item.label}</span>
                  <span className="mt-1 block text-xs text-paper/45">{item.detail}</span>
                </span>
                <input
                  type="checkbox"
                  className="workspace-switch"
                  checked={privacy[item.key]}
                  onChange={(event) => setPrivacy((current) => ({ ...current, [item.key]: event.target.checked }))}
                />
              </label>
            ))}
          </div>
          <button type="button" disabled={saving} onClick={() => void savePreferences()} className="workspace-button-primary mt-4 disabled:opacity-50">
            Save preferences
          </button>
        </Panel>
      </div>
      <Panel className="mt-3 p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><Eyebrow>Security · Clerk sessions</Eyebrow><h2 className="workspace-section-title mt-1">Active sessions</h2></div>
          <span className="text-[10px] text-paper/40">{sessionsLoaded ? `${currentSessions.length} ACTIVE` : "LOADING"}</span>
        </div>
        <div className="mt-4 divide-y divide-white/10">
          {!sessionsLoaded ? (
            <p className="py-4 text-sm text-paper/50">Loading sessions…</p>
          ) : currentSessions.length ? currentSessions.map((item) => {
            const isCurrent = item.id === currentSession?.id
            return (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="flex items-center gap-2 text-sm text-paper/75">
                  <span className={`size-1.5 rounded-full ${isCurrent ? "bg-phosphor" : "bg-paper/25"}`} />
                  Session since {item.createdAt.toLocaleString()} · Last active {item.lastActiveAt.toLocaleString()}
                </span>
                {isCurrent ? (
                  <span className="text-[10px] text-phosphor">This device</span>
                ) : (
                  <button type="button" onClick={() => void revokeSession(item.id)} className="text-xs text-copper hover:text-paper">
                    Revoke
                  </button>
                )}
              </div>
            )
          }) : <p className="py-4 text-sm text-paper/55">No active sessions are listed.</p>}
        </div>
      </Panel>
    </div>
  )
}

function DemoSettingsPage() {
  const [name, setName] = useState("Developer")
  const [email, setEmail] = useState("you@example.dev")
  const [saved, setSaved] = useState(false)
  const [privacy, setPrivacy] = useState({ sync: false, idle: true, analytics: false })
  const [sessions, setSessions] = useState(["This device · Current session", "Safari · Last active yesterday"])

  return (
    <div>
      <PageIntro
        eyebrow="Your account"
        title="Settings"
        description="Your preferences belong to you. Changes here are kept in this demo session only."
      />
      <div className="grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
        <Panel className="p-5 sm:p-7">
          <Eyebrow>Profile</Eyebrow>
          <h2 className="workspace-section-title mt-1">A few details</h2>
          <form
            className="mt-6 space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              setSaved(true)
            }}
          >
            <label className="workspace-field-label">
              Display name
              <input value={name} onChange={(event) => { setName(event.target.value); setSaved(false) }} />
            </label>
            <label className="workspace-field-label">
              Email address
              <input type="email" value={email} onChange={(event) => { setEmail(event.target.value); setSaved(false) }} />
            </label>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button type="submit" className="workspace-button-primary"><Check className="size-3.5" />Save changes</button>
              {saved && <span role="status" className="text-xs text-phosphor">Saved for this demo.</span>}
            </div>
          </form>
        </Panel>
        <Panel className="p-5 sm:p-7">
          <Eyebrow>Preferences</Eyebrow>
          <h2 className="workspace-section-title mt-1">Privacy, your way</h2>
          <div className="mt-5 divide-y divide-white/10">
            {[
              { key: "sync" as const, label: "Cloud sync", detail: "Keep summaries available across devices." },
              { key: "idle" as const, label: "Pause when idle", detail: "Stop counting after a stretch away." },
              { key: "analytics" as const, label: "Anonymous diagnostics", detail: "Help improve stability with basic usage data." },
            ].map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center justify-between gap-4 py-4">
                <span>
                  <span className="block text-sm text-paper/85">{item.label}</span>
                  <span className="mt-1 block text-xs text-paper/45">{item.detail}</span>
                </span>
                <input
                  type="checkbox"
                  className="workspace-switch"
                  checked={privacy[item.key]}
                  onChange={(event) => setPrivacy((current) => ({ ...current, [item.key]: event.target.checked }))}
                />
              </label>
            ))}
          </div>
        </Panel>
      </div>

      <Panel className="mt-3 p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><Eyebrow>Security</Eyebrow><h2 className="workspace-section-title mt-1">Active sessions</h2></div>
          <span className="text-[10px] text-paper/40">SAMPLE SESSION DATA</span>
        </div>
        <div className="mt-4 divide-y divide-white/10">
          {sessions.length ? sessions.map((session) => (
            <div key={session} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="flex items-center gap-2 text-sm text-paper/75">
                <span className={`size-1.5 rounded-full ${session.startsWith("This") ? "bg-phosphor" : "bg-paper/25"}`} />
                {session}
              </span>
              {session.startsWith("This") ? (
                <span className="text-[10px] text-phosphor">This device</span>
              ) : (
                <button type="button" onClick={() => setSessions((current) => current.filter((entry) => entry !== session))} className="text-xs text-copper hover:text-paper">
                  Revoke
                </button>
              )}
            </div>
          )) : <p className="py-4 text-sm text-paper/55">No active sessions are listed.</p>}
        </div>
      </Panel>
    </div>
  )
}

function IntegrationsPage({
  connected,
  onToggle,
  isDemo,
  getAuthToken,
}: {
  connected: Record<string, boolean>
  onToggle: (name: string) => void
  isDemo: boolean
  getAuthToken?: () => Promise<string | null>
}) {
  const [hackClub, setHackClub] = useState<{
    connected: boolean
    account: { email?: string | null; display_name?: string | null } | null
  } | null>(null)
  const [github, setGithub] = useState<{
    connected: boolean
    account: { login: string; display_name?: string | null } | null
  } | null>(null)
  const [integrationError, setIntegrationError] = useState("")

  useEffect(() => {
    if (isDemo || !getAuthToken) return
    let active = true
    void (async () => {
      try {
        const token = await getAuthToken()
        const response = await fetch("/api/integrations/hackclub", {
          headers: token ? { authorization: `Bearer ${token}` } : {},
        })
        const result = await response.json() as {
          connected?: boolean
          account?: { email?: string | null; display_name?: string | null } | null
          error?: string
          missing?: string[]
        }
        if (!response.ok) {
          const suffix = result.missing?.length ? ` Missing: ${result.missing.join(", ")}.` : ""
          throw new Error(`${result.error ?? "Could not load Hack Club status."}${suffix}`)
        }
        if (active) setHackClub({ connected: Boolean(result.connected), account: result.account ?? null })
      } catch (error) {
        if (active) setIntegrationError(error instanceof Error ? error.message : "Could not load integration status.")
      }
    })()
    return () => { active = false }
  }, [getAuthToken, isDemo])

  useEffect(() => {
    if (isDemo || !getAuthToken) return
    let active = true
    void (async () => {
      try {
        const token = await getAuthToken()
        const response = await fetch("/api/integrations/github", {
          headers: token ? { authorization: `Bearer ${token}` } : {},
        })
        const result = await response.json() as {
          connected?: boolean
          account?: { login: string; display_name?: string | null } | null
          error?: string
          missing?: string[]
        }
        if (!response.ok) {
          const suffix = result.missing?.length ? ` Missing: ${result.missing.join(", ")}.` : ""
          throw new Error(`${result.error ?? "Could not load GitHub status."}${suffix}`)
        }
        if (active) setGithub({ connected: Boolean(result.connected), account: result.account ?? null })
      } catch (error) {
        if (active) setIntegrationError(error instanceof Error ? error.message : "Could not load GitHub status.")
      }
    })()
    return () => { active = false }
  }, [getAuthToken, isDemo])

  async function disconnectGitHub() {
    if (!getAuthToken) return
    setIntegrationError("")
    try {
      const token = await getAuthToken()
      const response = await fetch("/api/integrations/github", {
        method: "DELETE",
        headers: token ? { authorization: `Bearer ${token}` } : {},
      })
      if (!response.ok) {
        const result = await response.json() as { error?: string }
        throw new Error(result.error ?? "Could not disconnect GitHub.")
      }
      setGithub({ connected: false, account: null })
    } catch (error) {
      setIntegrationError(error instanceof Error ? error.message : "Could not disconnect GitHub.")
    }
  }

  async function disconnectHackClub() {
    if (!getAuthToken) return
    setIntegrationError("")
    try {
      const token = await getAuthToken()
      const response = await fetch("/api/integrations/hackclub", {
        method: "DELETE",
        headers: token ? { authorization: `Bearer ${token}` } : {},
      })
      if (!response.ok) {
        const result = await response.json() as { error?: string }
        throw new Error(result.error ?? "Could not disconnect Hack Club.")
      }
      setHackClub({ connected: false, account: null })
    } catch (error) {
      setIntegrationError(error instanceof Error ? error.message : "Could not disconnect Hack Club.")
    }
  }

  const integrations = [
    { name: "GitHub", type: "OAuth account", detail: "Link your GitHub identity. Project repository links are sent by the editor with each heartbeat.", icon: Code2 },
    { name: "Hack Club", type: "OAuth account", detail: "Link a Hack Club account to your signed-in Surfer Time profile.", icon: Sparkles },
    { name: "Google", type: "Clerk sign-in", detail: "Enable Google as a sign-in provider in your Clerk dashboard.", icon: SquareArrowOutUpRight },
    { name: "VS Code", type: "Editor", detail: "Editor event collection is not enabled yet.", icon: Code2 },
    { name: "Cursor", type: "Editor", detail: "Editor event collection is not enabled yet.", icon: Zap },
  ]

  return (
    <div>
      <PageIntro
        eyebrow="Your tools, together"
        title="Integrations"
        description={isDemo
          ? "Preview account connections and editor integrations. Demo controls do not contact external services."
          : "Manage your Hack Club account link and review the available sign-in and editor integrations."}
      />
      {(isDemo || integrationError) && (
        <Panel className="mb-7 flex items-start gap-3 border-phosphor/15 bg-phosphor/[0.04] p-4">
          <Shield className="mt-0.5 size-4 shrink-0 text-phosphor" />
          <p role={integrationError ? "alert" : undefined} className="text-xs leading-relaxed text-paper/65">
            {integrationError || "Connections shown here are sample states only. OAuth and account data are not used in demo mode."}
          </p>
        </Panel>
      )}
      <div className="mb-3 flex items-end justify-between">
        <div><Eyebrow>Available connections</Eyebrow><h2 className="workspace-section-title mt-1">Pick up where you work</h2></div>
        <span className="font-mono text-[10px] text-paper/45">
          {isDemo
            ? `${Object.values(connected).filter(Boolean).length} DEMO`
            : `${Number(hackClub?.connected) + Number(github?.connected)} LINKED`}
        </span>
      </div>
      <div className="grid gap-x-8 sm:grid-cols-2">
        {integrations.map(({ name, type, detail, icon: Icon }) => {
          const isHackClub = name === "Hack Club"
          const isGitHub = name === "GitHub"
          const isConnected = isHackClub
            ? (isDemo ? Boolean(connected[name]) : Boolean(hackClub?.connected))
            : isGitHub
              ? (isDemo ? Boolean(connected[name]) : Boolean(github?.connected))
            : isDemo && Boolean(connected[name])
          return (
            <article key={name} className="flex items-center gap-4 border-b border-white/10 py-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-paper/75"><Icon className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm text-paper/90">{name}</h3>
                  <span className="font-mono text-[8px] tracking-wider text-paper/40 uppercase">{type}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-paper/50">{detail}</p>
                <p className={`mt-2 text-[10px] ${isConnected ? "text-phosphor" : "text-paper/40"}`}>
                  <span className={`mr-1 inline-block size-1 rounded-full ${isConnected ? "bg-phosphor" : "bg-paper/35"}`} />
                  {isHackClub && !isDemo && hackClub?.connected
                    ? `Connected${hackClub.account?.display_name ? ` · ${hackClub.account.display_name}` : ""}`
                    : isGitHub && !isDemo && github?.connected
                      ? `Connected · @${github.account?.login}`
                    : isConnected
                      ? (isDemo ? "Connected · demo" : "Available in Clerk")
                      : isHackClub && !isDemo && !hackClub
                        ? "Checking connection…"
                      : isGitHub && !isDemo && !github
                        ? "Checking connection…"
                        : isDemo
                          ? "Not connected · demo"
                          : isHackClub
                            ? "Not connected"
                            : "Provider / editor setup"}
                </p>
              </div>
              {isHackClub || isGitHub ? (
                isDemo ? (
                  <button
                    type="button"
                    onClick={() => onToggle(name)}
                    className={isConnected ? "workspace-button-quiet shrink-0" : "workspace-button-primary shrink-0"}
                  >
                    {isConnected ? "Disconnect" : "Connect"}
                  </button>
                ) : isConnected ? (
                  <button type="button" onClick={isGitHub ? disconnectGitHub : disconnectHackClub} className="workspace-button-quiet shrink-0">
                    Disconnect
                  </button>
                ) : (
                  <a href={`/api/integrations/${isGitHub ? "github" : "hackclub"}/connect`} className="workspace-button-primary shrink-0">
                    Connect
                  </a>
                )
              ) : (
                <span className={`shrink-0 text-[10px] ${isDemo ? "text-paper/45" : "text-paper/35"}`}>
                  {isDemo ? (
                    <button
                      type="button"
                      onClick={() => onToggle(name)}
                      className="workspace-text-link"
                    >
                      {isConnected ? "Disconnect" : "Connect"}
                    </button>
                  ) : "Managed separately"}
                </span>
              )}
            </article>
          )
        })}
      </div>
      {!isDemo && getAuthToken && <WorkTokenManager getAuthToken={getAuthToken} />}
      <Panel className="mt-8 flex items-center gap-3 p-4">
        <Clock3 className="size-4 shrink-0 text-copper" />
        <p className="text-xs text-paper/55">Work Tokens authorize heartbeat uploads. They are stored as hashes and shown only once when created.</p>
      </Panel>
    </div>
  )
}

type WorkTokenRecord = {
  id: string
  name: string
  token_prefix: string
  created_at: string
  last_used_at: string | null
}

function WorkTokenManager({ getAuthToken }: { getAuthToken: () => Promise<string | null> }) {
  const [tokens, setTokens] = useState<WorkTokenRecord[]>([])
  const [name, setName] = useState("")
  const [secret, setSecret] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const apiRequest = useCallback(async (url: string, init?: RequestInit) => {
    const clerkToken = await getAuthToken()
    const response = await fetch(url, {
      ...init,
      headers: {
        ...(init?.headers ?? {}),
        ...(clerkToken ? { authorization: `Bearer ${clerkToken}` } : {}),
        ...(init?.body ? { "content-type": "application/json" } : {}),
      },
    })
    const result = response.status === 204 ? null : await response.json() as { error?: string }
    if (!response.ok) throw new Error(result?.error ?? "The API request failed.")
    return result
  }, [getAuthToken])

  const refresh = useCallback(async () => {
    const result = await apiRequest("/api/work-tokens") as { tokens: WorkTokenRecord[] }
    setTokens(result.tokens)
  }, [apiRequest])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        await refresh()
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : "Could not load Work Tokens.")
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [refresh])

  async function createToken(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    setSecret("")
    try {
      const result = await apiRequest("/api/work-tokens", {
        method: "POST",
        body: JSON.stringify({ name }),
      }) as { secret: string }
      setSecret(result.secret)
      setName("")
      await refresh()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create Work Token.")
    } finally {
      setBusy(false)
    }
  }

  async function revokeToken(token: WorkTokenRecord) {
    if (!window.confirm(`Revoke “${token.name}”? Any client using this token will stop sending heartbeats.`)) return
    setError("")
    try {
      await apiRequest(`/api/work-tokens/${encodeURIComponent(token.id)}`, { method: "DELETE" })
      setTokens((current) => current.filter((entry) => entry.id !== token.id))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not revoke Work Token.")
    }
  }

  return (
    <Panel className="mt-10 p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow>Heartbeat API</Eyebrow>
          <h2 className="workspace-section-title mt-1">Work Tokens</h2>
        </div>
        <span className="font-mono text-[9px] text-paper/40">MAX 20 ACTIVE</span>
      </div>
      <p className="mt-2 max-w-xl text-xs leading-relaxed text-paper/55">
        Create a bearer token for a trusted local client to send activity heartbeats. Keep it private; the secret cannot be viewed again after this moment.
      </p>

      <form onSubmit={createToken} className="mt-5 flex flex-col gap-2 sm:flex-row">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={80}
          placeholder="e.g. Mac mini"
          aria-label="Work Token name"
          className="min-h-10 flex-1 rounded-full border border-white/10 bg-black/20 px-4 text-xs text-paper outline-none focus:border-phosphor/50"
        />
        <button type="submit" disabled={busy} className="workspace-button-primary disabled:opacity-50">
          {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Zap className="size-3.5" />}
          Create token
        </button>
      </form>

      {secret && (
        <div className="mt-4 rounded-xl border border-phosphor/25 bg-phosphor/[0.06] p-4">
          <p className="text-xs text-phosphor">Copy this secret now. It will not be displayed again.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all font-mono text-xs text-paper">{secret}</code>
            <button type="button" onClick={() => void navigator.clipboard.writeText(secret)} className="workspace-button-quiet">
              <Copy className="size-3.5" /> Copy
            </button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mt-4 text-xs text-[#e18b76]">{error}</p>}
      <div className="mt-5 divide-y divide-white/10 border-t border-white/10">
        {loading ? (
          <p className="py-5 text-xs text-paper/50">Loading tokens…</p>
        ) : tokens.length ? tokens.map((token) => (
          <div key={token.id} className="flex flex-wrap items-center gap-3 py-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-paper/85">{token.name}</p>
              <p className="mt-1 font-mono text-[10px] text-paper/45">
                {token.token_prefix}… · {token.last_used_at ? `last used ${new Date(token.last_used_at).toLocaleString()}` : "not used yet"}
              </p>
            </div>
            <button type="button" onClick={() => void revokeToken(token)} className="workspace-button-quiet">
              <Trash2 className="size-3.5" /> Revoke
            </button>
          </div>
        )) : (
          <p className="py-5 text-xs text-paper/50">No active Work Tokens yet.</p>
        )}
      </div>
    </Panel>
  )
}

function NotFound({ onNavigate }: { onNavigate: Navigate }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-start justify-center">
      <Eyebrow>Lost at sea</Eyebrow>
      <h1 className="workspace-title mt-2">That page isn’t here.</h1>
      <p className="mt-2 text-sm text-paper/60">The route may have changed, or this part of the demo hasn’t been charted.</p>
      <button type="button" onClick={() => onNavigate("/app")} className="workspace-button-primary mt-6">
        <Home className="size-3.5" /> Back home
      </button>
    </div>
  )
}
