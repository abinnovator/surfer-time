import { useEffect, useState, type ReactNode } from "react"

export type Navigate = (path: string) => void

export function AppLink({
  href,
  onNavigate,
  children,
  className,
  ariaLabel,
}: {
  href: string
  onNavigate: Navigate
  children: ReactNode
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

export type ProjectView = {
  slug: string
  name: string
  time: string
  today: string
  activity: string
  color: string
  githubUrl?: string | null
}

export type ApiProject = {
  project_name: string
  github_url: string | null
  total_seconds: number
  last_active: string
}

export type DashboardSummary = {
  totalSeconds: number
  heartbeatCount: number
  projects: ApiProject[]
  activityTotals: { activity: string; seconds: number }[]
}

export type DashboardState = {
  data: DashboardSummary | null
  loading: boolean
  error: string
}

export type AuthTokenGetter = () => Promise<string | null>

export const demoProjects: ProjectView[] = [
  { slug: "surfer-time", name: "Surfer Time", time: "86h 24m", today: "3h 18m", activity: "Active today", color: "var(--phosphor)" },
  { slug: "harbor-cli", name: "Harbor CLI", time: "64h 08m", today: "1h 42m", activity: "Active today", color: "var(--copper)" },
  { slug: "field-notes", name: "Field Notes", time: "42h 51m", today: "—", activity: "Last active 4 days ago", color: "var(--amber)" },
  { slug: "open-source", name: "Open source", time: "24h 47m", today: "—", activity: "Last active 1 week ago", color: "#819b83" },
]

export const demoActivityRows = [
  { label: "Hands-on", value: "4h 12m", amount: 72, color: "var(--phosphor)" },
  { label: "AI-assisted", value: "1h 48m", amount: 42, color: "var(--copper)" },
  { label: "Reviewing", value: "52m", amount: 22, color: "var(--amber)" },
  { label: "Testing", value: "41m", amount: 17, color: "#819b83" },
]

export const demoWeekActivity = [
  { day: "Mon", hours: [46, 28, 16, 10] },
  { day: "Tue", hours: [61, 17, 14, 8] },
  { day: "Wed", hours: [39, 31, 18, 12] },
  { day: "Thu", hours: [72, 15, 8, 5] },
  { day: "Fri", hours: [52, 23, 15, 10] },
  { day: "Sat", hours: [28, 22, 32, 18] },
  { day: "Sun", hours: [43, 26, 19, 12] },
]

export function useDashboardSummary(getAuthToken?: AuthTokenGetter): DashboardState {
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

export function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${hours}h ${minutes.toString().padStart(2, "0")}m`
}

export function projectFromApi(project: ApiProject): ProjectView {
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

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`workspace-panel ${className}`}>{children}</section>
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="workspace-eyebrow">{children}</p>
}

export function PageIntro({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description?: string
  action?: ReactNode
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
