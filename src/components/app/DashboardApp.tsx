import { SignInButton, UserButton, useAuth, useUser } from "@clerk/react"
import { useCallback, useState } from "react"
import {
  Code2,
  FileText,
  Home,
  LoaderCircle,
  Settings,
  Unplug,
  UserRound,
} from "lucide-react"
import { DocsPage } from "./DocsPage"
import { HomePage } from "./HomePage"
import { IntegrationsPage } from "./IntegrationsPage"
import { ProjectDetail, ProjectsPage } from "./ProjectsPage"
import { SettingsPage } from "./SettingsPage"
import { WorkTokenManager } from "./WorkTokenManager"
import {
  AppLink,
  demoProjects,
  Eyebrow,
  projectFromApi,
  useDashboardSummary,
  type Navigate,
} from "./shared"

const navigation = [
  { path: "/app", label: "Home", icon: Home },
  { path: "/app/projects", label: "Projects", icon: Code2 },
  { path: "/app/docs", label: "Docs", icon: FileText },
  { path: "/app/settings", label: "Settings", icon: Settings },
  { path: "/app/integrations", label: "OAuth", icon: Unplug },
]

function isActivePath(pathname: string, path: string) {
  return path === "/app" ? pathname === path : pathname.startsWith(path)
}

const BottomNav = ({
  pathname,
  onNavigate,
  profilePath,
}: {
  pathname: string
  onNavigate: Navigate
  profilePath?: string
}) => {
  const links = profilePath
    ? [...navigation, { path: profilePath, label: "Profile", icon: UserRound }]
    : navigation
  return (
    <nav aria-label="Main navigation" className="workspace-nav">
      {links.map(({ path, label, icon: Icon }) => {
        const active = label === "Profile" ? pathname.startsWith("/users/") : isActivePath(pathname, path)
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

export const DashboardApp = ({
  pathname,
  onNavigate,
  authEnabled,
}: {
  pathname: string
  onNavigate: Navigate
  authEnabled: boolean
}) => {
  if (!authEnabled) {
    return <DashboardWorkspace pathname={pathname} onNavigate={onNavigate} isDemo />
  }
  return <ClerkDashboard pathname={pathname} onNavigate={onNavigate} />
}

const ClerkDashboard = ({
  pathname,
  onNavigate,
}: {
  pathname: string
  onNavigate: Navigate
}) => {
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const { user } = useUser()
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
      profilePath={user ? `/users/${encodeURIComponent(user.id)}` : undefined}
    />
  )
}

const WorkspaceGate = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="workspace-page min-h-svh bg-[#070707] p-2 sm:p-3 md:p-4">
      <div className="workspace-frame flex min-h-[calc(100svh-1rem)] items-center justify-center rounded-[1.25rem] bg-[#191819] p-6 sm:min-h-[calc(100svh-1.5rem)] sm:rounded-[1.6rem] md:rounded-[2rem]">
        <div className="flex flex-col items-center text-center">{children}</div>
      </div>
    </div>
  )
}

const DashboardWorkspace = ({
  pathname,
  onNavigate,
  isDemo,
  getAuthToken,
  profilePath,
}: {
  pathname: string
  onNavigate: Navigate
  isDemo: boolean
  getAuthToken?: () => Promise<string | null>
  profilePath?: string
}) => {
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
    ? demoProjects.find((item) => item.slug === slug)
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
              workTokenManager={!isDemo && getAuthToken ? <WorkTokenManager getAuthToken={getAuthToken} /> : null}
            />
          )}
          {!["", "projects", "docs", "settings", "integrations"].includes(section) && (
            <NotFound onNavigate={onNavigate} />
          )}
          {section === "projects" && slug && !project && (isDemo || !dashboard.loading) && (
            <NotFound onNavigate={onNavigate} />
          )}
        </main>
        <BottomNav pathname={pathname} onNavigate={onNavigate} profilePath={profilePath} />
      </div>
    </div>
  )
}

const NotFound = ({ onNavigate }: { onNavigate: Navigate }) => {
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
