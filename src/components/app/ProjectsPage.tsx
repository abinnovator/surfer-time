import { useEffect, useState, lazy, Suspense } from "react"
import { ArrowLeft, Code2, Search, SquareArrowOutUpRight } from "lucide-react"
import {
  AppLink, demoActivityRows, demoProjects, demoWeekActivity, Eyebrow, formatDuration,
  PageIntro, Panel, projectFromApi, type DashboardState, type Navigate, type ProjectView,
} from "./shared"

const EffortDoughnut = lazy(() => import("./EffortDoughnut"))

export const ProjectRow = ({
  project,
  onNavigate,
}: {
  project: ProjectView
  onNavigate: Navigate
}) => {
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

export const ProjectsPage = ({
  onNavigate,
  isDemo,
  dashboard,
}: {
  onNavigate: Navigate
  isDemo: boolean
  dashboard: DashboardState
}) => {
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("All projects")
  const availableProjects = isDemo
    ? demoProjects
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

export const ProjectDetail = ({
  project,
  onNavigate,
  isDemo,
  getAuthToken,
}: {
  project: ProjectView
  onNavigate: Navigate
  isDemo: boolean
  getAuthToken?: () => Promise<string | null>
}) => {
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
    ? demoActivityRows.map((row) => ({ ...row, seconds: 0 }))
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
    ? demoWeekActivity.map((item) => ({ day: item.day, seconds: item.hours.reduce((sum, hours) => sum + hours, 0) }))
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

