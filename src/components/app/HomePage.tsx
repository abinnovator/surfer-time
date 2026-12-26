import { useEffect, useState } from "react"
import { ArrowRight, ChevronDown, Pause, Play, RotateCcw, Timer } from "lucide-react"
import {
  AppLink, demoActivityRows, demoProjects, demoWeekActivity, Eyebrow, formatDuration, PageIntro, Panel,
  projectFromApi,
  type DashboardState, type DashboardSummary, type Navigate,
} from "./shared"
import { ProjectRow } from "./ProjectsPage"

export const HomePage = ({
  onNavigate,
  isDemo,
  dashboard,
}: {
  onNavigate: Navigate
  isDemo: boolean
  dashboard: DashboardState
}) => {
  const displayedProjects = isDemo
    ? demoProjects.slice(0, 4)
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
    ? demoActivityRows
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
        {demoWeekActivity.map((item) => (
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

