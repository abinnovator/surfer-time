import { useEffect, useState } from "react"
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  Tooltip,
  type ChartOptions,
} from "chart.js"
import { Bar, Doughnut } from "react-chartjs-2"
import { ArrowLeft, Check, Code2, Copy, Home, LoaderCircle, Settings, FileText } from "lucide-react"
import { AppLink, formatDuration, type Navigate } from "./shared"

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip)

type PublicProfile = {
  id: string
  name: string
  username: string
  avatarUrl: string | null
  totalSeconds: number
  projects: { project_name: string; total_seconds: number; github_url: string | null }[]
  languages: { language: string; seconds: number }[]
  editors: { editor: string; seconds: number }[]
  operatingSystems: { operating_system: string; seconds: number }[]
  dailyActivity: { day: string; seconds: number }[]
}

type Props = {
  userId: string
  pathname: string
  onNavigate: Navigate
}

const languageColors = ["#35bfd2", "#ffae45", "#8a72f5", "#ff8b83", "#c6cf72", "#b37a4e"]
const activityDateFormatter = new Intl.DateTimeFormat("en", {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
})

const ActivityHeatmap = ({ activity }: { activity: PublicProfile["dailyActivity"] }) => {
  const days = activity.map((item) => ({
    ...item,
    date: new Date(`${item.day}T00:00:00.000Z`),
  }))
  const leadingDays = days[0]?.date.getUTCDay() ?? 0
  const cells: (typeof days[number] | null)[] = [
    ...Array.from({ length: leadingDays }, () => null),
    ...days,
  ]
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) =>
    cells.slice(index * 7, index * 7 + 7),
  )
  const monthLabels = new Map<number, string>()
  if (days[0]) monthLabels.set(0, days[0].date.toLocaleString("en", { month: "short", timeZone: "UTC" }))
  for (const [index, day] of days.entries()) {
    if (day.date.getUTCDate() === 1) {
      monthLabels.set(Math.floor((leadingDays + index) / 7), day.date.toLocaleString("en", {
        month: "short",
        timeZone: "UTC",
      }))
    }
  }
  const totalSeconds = days.reduce((total, day) => total + day.seconds, 0)
  const gridTemplateColumns = `repeat(${weeks.length}, minmax(8px, 1fr))`

  return (
    <section className="workspace-profile-panel workspace-profile-activity max-h-[200px]">
      <div className="workspace-activity-heading">
        <h2 className="workspace-profile-panel-title">Activity</h2>
        <p>{formatDuration(totalSeconds)} <span>in the past year</span></p>
      </div>
      <div className="workspace-activity-scroll">
        <div
          className="workspace-activity-content"
        >
          <div className="workspace-activity-months" style={{ gridTemplateColumns }}>
            {[...monthLabels.entries()].map(([week, month]) => (
              <span key={`${week}-${month}`} style={{ gridColumn: week + 1 }}>{month}</span>
            ))}
          </div>
          <ol aria-label="Daily tracked time for the past year" className="workspace-activity-grid" style={{ gridTemplateColumns }}>
            {weeks.map((week, weekIndex) => (
              <li className="workspace-activity-week" key={weekIndex}>
                {week.map((day, weekday) => {
                  if (!day) {
                    return <span aria-hidden="true" className="workspace-activity-day is-empty" key={weekday} />
                  }
                  const level = day.seconds === 0 ? 0
                    : day.seconds <= 1800 ? 1
                      : day.seconds <= 7200 ? 2
                        : day.seconds <= 14400 ? 3
                          : 4
                  const dateLabel = activityDateFormatter.format(day.date)
                  const durationLabel = formatDuration(day.seconds)
                  return (
                    <span
                      aria-label={`${dateLabel}: ${durationLabel} tracked`}
                      className="workspace-activity-day"
                      data-level={level}
                      key={day.day}
                      role="img"
                      title={`${dateLabel} · ${durationLabel} tracked`}
                    />
                  )
                })}
              </li>
            ))}
          </ol>
        </div>
      </div>

    </section>
  )
}

const PublicStatsBadge = ({ userId, name }: { userId: string; name: string }) => {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState("")
  const encodedId = encodeURIComponent(userId)
  const profileUrl = `${window.location.origin}/users/${encodedId}`
  const badgeUrl = `${window.location.origin}/api/users/${encodedId}/badge.svg`
  const markdown = `[![Surfer Time stats](${badgeUrl})](${profileUrl})`

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown)
      setCopied(true)
      setCopyError("")
    } catch {
      setCopied(false)
      setCopyError("Clipboard access is unavailable. Copy the Markdown above.")
    }
  }

  return (
    <section className="workspace-profile-panel workspace-profile-badge">
      <h2 className="workspace-profile-panel-title">Share your stats</h2>
      <div className="workspace-profile-badge-layout">
        <a href={badgeUrl} target="_blank" rel="noreferrer" className="workspace-profile-badge-preview">
          <img src={badgeUrl} alt={`${name}'s Surfer Time language stats`} loading="lazy" />
        </a>
        <div className="min-w-0">
          <p className="workspace-profile-badge-label">Embed your language stats</p>
          <p className="workspace-profile-badge-help">Add this to a GitHub README or any page that supports Markdown.</p>
          <pre className="workspace-profile-badge-markdown"><code>{markdown}</code></pre>
          <button type="button" className="workspace-button-quiet" onClick={() => void copyMarkdown()}>
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy Markdown"}
          </button>
          {copyError && <p role="alert" className="mt-2 text-xs text-[#e99a7c]">{copyError}</p>}
        </div>
      </div>
    </section>
  )
}

const ProfileBreakdown = ({
  title,
  items,
  emptyMessage,
}: {
  title: string
  items: { name: string; seconds: number }[]
  emptyMessage: string
}) => {
  const data = items.length
    ? {
        labels: items.map((item) => item.name),
        datasets: [{
          data: items.map((item) => item.seconds),
          backgroundColor: items.map((_, index) => languageColors[index % languageColors.length]),
          borderWidth: 0,
          hoverOffset: 5,
        }],
      }
    : null

  return (
    <section className="workspace-profile-panel">
      <h2 className="workspace-profile-panel-title">{title}</h2>
      {data ? (
        <>
          <div className="workspace-profile-language-chart">
            <Doughnut data={data} options={doughnutOptions} />
          </div>
          <ul className="workspace-profile-language-list">
            {items.map((item, index) => (
              <li key={item.name}>
                <span className="size-2 rounded-full" style={{ backgroundColor: languageColors[index % languageColors.length] }} />
                <span>{item.name}</span>
                <span className="ml-auto font-mono text-[10px] text-paper/55">{formatDuration(item.seconds)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="workspace-profile-empty">{emptyMessage}</p>
      )}
    </section>
  )
}

const doughnutOptions: ChartOptions<"doughnut"> = {
  maintainAspectRatio: false,
  cutout: "58%",
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (context) => `${context.label}: ${formatDuration(Number(context.raw))}`,
      },
    },
  },
}

const barOptions: ChartOptions<"bar"> = {
  indexAxis: "y",
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (context) => formatDuration(Number(context.raw)),
      },
    },
  },
  scales: {
    x: { display: false, beginAtZero: true },
    y: {
      grid: { display: false },
      border: { display: false },
      ticks: { color: "rgb(239 228 210 / 65%)", font: { family: "Geist Variable", size: 11 } },
    },
  },
}

const ProfileNavigation = ({ pathname, onNavigate }: Pick<Props, "pathname" | "onNavigate">) => {
  const links = [
    { href: "/app", label: "Home", icon: Home },
    { href: "/app/projects", label: "Projects", icon: Code2 },
    { href: "/app/docs", label: "Docs", icon: FileText },
    { href: "/app/settings", label: "Settings", icon: Settings },
    { href: pathname, label: "Profile", icon: null },
  ]

  return (
    <nav aria-label="Profile navigation" className="workspace-nav">
      {links.map(({ href, label, icon: Icon }) => {
        const active = label === "Profile"
        return (
          <AppLink
            key={label}
            href={href}
            onNavigate={onNavigate}
            ariaLabel={label}
            className={`workspace-nav-link${active ? " is-active" : ""}`}
          >
            {Icon && <Icon className="size-4 sm:hidden" aria-hidden="true" />}
            <span className="hidden sm:inline">{label}</span>
          </AppLink>
        )
      })}
    </nav>
  )
}

export const PublicProfilePage = ({ userId, pathname, onNavigate }: Props) => {
  const [result, setResult] = useState<{
    userId: string
    profile: PublicProfile | null
    error: string
  } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch(`/api/users/${encodeURIComponent(userId)}/profile`, {
          signal: controller.signal,
        })
        const contentType = response.headers.get("content-type") ?? ""
        if (!contentType.toLowerCase().includes("application/json")) {
          throw new Error(
            `The profile API returned a non-JSON response (HTTP ${response.status}). Check that the deployment routes /api requests to the backend.`,
          )
        }
        let result: PublicProfile & { error?: string }
        try {
          result = await response.json() as PublicProfile & { error?: string }
        } catch {
          throw new Error("The profile API returned invalid JSON.")
        }
        if (!response.ok) throw new Error(result.error ?? "Could not load this profile.")
        setResult({ userId, profile: result, error: "" })
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setResult({
            userId,
            profile: null,
            error: requestError instanceof Error ? requestError.message : "Could not load this profile.",
          })
        }
      }
    })()
    return () => controller.abort()
  }, [userId])

  const loading = result?.userId !== userId
  const profile = result?.userId === userId ? result.profile : null
  const error = result?.userId === userId ? result.error : ""
  const projectChartData = profile?.projects.length
    ? {
        labels: profile.projects.map((project) => `${project.project_name} · ${formatDuration(project.total_seconds)}`),
        datasets: [{
          data: profile.projects.map((project) => project.total_seconds),
          backgroundColor: profile.projects.map((_, index) => ["#f43f5e", "#f97316", "#eab308", "#22c55e", "#35bfd2", "#8a72f5"][index % 6]),
          borderRadius: 4,
          barThickness: 30,
        }],
      }
    : null
  return (
    <div className="workspace-page min-h-svh bg-[#070707] p-2 sm:p-3 md:p-4">
      <div className="workspace-frame relative mx-auto min-h-[calc(100svh-2rem)] max-w-[1800px] rounded-[1.25rem] bg-[#191819] px-5 pb-28 pt-5 sm:min-h-[calc(100svh-2.5rem)] sm:rounded-[1.6rem] sm:px-8 sm:pb-32 sm:pt-7 md:min-h-[calc(100svh-3rem)] md:rounded-[2rem] md:px-12 md:pt-10">
        <div className="mx-auto max-w-[1100px]">
          <AppLink href="/dashboard" onNavigate={onNavigate} className="workspace-text-link mb-5">
            <ArrowLeft className="size-3.5" /> Surfer Time
          </AppLink>
          {loading ? (
            <div className="flex min-h-[55vh] items-center justify-center gap-3 text-sm text-paper/60">
              <LoaderCircle className="size-4 animate-spin text-phosphor" /> Loading public profile…
            </div>
          ) : error || !profile ? (
            <div className="flex min-h-[55vh] flex-col items-center justify-center text-center">
              <p className="workspace-eyebrow">Profile unavailable</p>
              <h1 className="workspace-title mt-3">Not on the map.</h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-paper/60">
                {error || "This profile does not exist or has not been made public."}
              </p>
              <AppLink href="/" onNavigate={onNavigate} className="workspace-button-primary mt-6">
                <ArrowLeft className="size-3.5" /> Back to Surfer Time
              </AppLink>
            </div>
          ) : (
            <>
              <header className="workspace-profile-header">
                {profile.avatarUrl ? (
                  <img className="workspace-profile-avatar" src={profile.avatarUrl} alt="" />
                ) : (
                  <div className="workspace-profile-avatar workspace-profile-avatar-fallback" aria-hidden="true">
                    {profile.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="workspace-profile-name">{profile.name}</h1>
                  <p className="workspace-profile-username">@{profile.username}</p>
                  <p className="mt-3 font-mono text-[10px] tracking-wider text-paper/45 uppercase">
                    {formatDuration(profile.totalSeconds)} tracked
                  </p>
                </div>
              </header>

              <main className="workspace-profile-grid">

                <section className="workspace-profile-panel">
                  <h2 className="workspace-profile-panel-title">Project durations</h2>
                  {projectChartData ? (
                    <div
                      className="workspace-profile-project-chart"
                      style={{ height: `${Math.max(180, profile.projects.length * 42)}px` }}
                      role="img"
                      aria-label="Tracked time by project"
                    >
                      <Bar data={projectChartData} options={barOptions} />
                    </div>
                  ) : (
                    <p className="workspace-profile-empty">No project activity to share yet.</p>
                  )}
                </section>

                <ProfileBreakdown
                  title="Languages"
                  items={profile.languages.map(({ language, seconds }) => ({ name: language, seconds }))}
                  emptyMessage="No language data yet. Editor integrations can include the detected language with each heartbeat."
                />
                <ProfileBreakdown
                  title="Editors"
                  items={profile.editors.map(({ editor, seconds }) => ({ name: editor, seconds }))}
                  emptyMessage="No editor data yet. Editor integrations can include the editor name with each heartbeat."
                />
                <ProfileBreakdown
                  title="Operating systems"
                  items={profile.operatingSystems.map(({ operating_system, seconds }) => ({ name: operating_system, seconds }))}
                  emptyMessage="No operating-system data yet. Editor integrations can include the operating system with each heartbeat."
                    />
                    <PublicStatsBadge userId={profile.id} name={profile.name} />
                  <ActivityHeatmap activity={profile.dailyActivity} />
              </main>
            </>
          )}
        </div>
        <ProfileNavigation pathname={pathname} onNavigate={onNavigate} />
      </div>
    </div>
  )
}
