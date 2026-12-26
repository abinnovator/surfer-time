import { useEffect, useState, type ReactNode } from "react"
import { Clock3, Code2, LoaderCircle, Shield, Sparkles, SquareArrowOutUpRight, Zap } from "lucide-react"
import { Eyebrow, PageIntro, Panel, type AuthTokenGetter } from "./shared"

type Props = {
  connected: Record<string, boolean>
  onToggle: (name: string) => void
  isDemo: boolean
  getAuthToken?: AuthTokenGetter
  workTokenManager?: ReactNode
}

type LinkedAccount<T> = {
  connected: boolean
  account: T | null
}

const integrations = [
  { name: "GitHub", type: "OAuth account", detail: "Link your GitHub identity. Project repository links are sent by the editor with each heartbeat.", icon: Code2 },
  { name: "Hack Club", type: "OAuth account", detail: "Link a Hack Club account to your signed-in Surfer Time profile.", icon: Sparkles },
  { name: "Google", type: "Clerk sign-in", detail: "Enable Google as a sign-in provider in your Clerk dashboard.", icon: SquareArrowOutUpRight },
  { name: "VS Code", type: "Editor", detail: "Editor event collection is not enabled yet.", icon: Code2 },
  { name: "Cursor", type: "Editor", detail: "Editor event collection is not enabled yet.", icon: Zap },
]

export const IntegrationsPage = ({
  connected,
  onToggle,
  isDemo,
  getAuthToken,
  workTokenManager,
}: Props) => {
  const [hackClub, setHackClub] = useState<LinkedAccount<{ email?: string | null; display_name?: string | null }> | null>(null)
  const [github, setGithub] = useState<LinkedAccount<{ login: string; display_name?: string | null }> | null>(null)
  const [integrationError, setIntegrationError] = useState("")
  const [connectionNotice, setConnectionNotice] = useState("")
  const [connecting, setConnecting] = useState("")

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const provider = params.has("github") ? "GitHub" : params.has("hackclub") ? "Hack Club" : ""
    if (!provider) return
    const param = provider === "GitHub" ? "github" : "hackclub"
    const result = params.get(param)
    const messages: Record<string, string> = {
      connected: `${provider} connected successfully.`,
      denied: `${provider} connection was cancelled.`,
      expired: `${provider} connection expired. Please try again.`,
      error: `${provider} could not be connected. Check the server logs and try again.`,
    }
    if (result) setConnectionNotice(messages[result] ?? `${provider} connection failed.`)
    params.delete(param)
    const query = params.toString()
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`)
  }, [])

  useEffect(() => {
    if (isDemo || !getAuthToken) return
    let active = true
    void (async () => {
      try {
        const token = await getAuthToken()
        if (!token) throw new Error("Your sign-in session has expired. Sign in again.")
        const headers = { authorization: `Bearer ${token}` }
        const [githubResponse, hackClubResponse] = await Promise.all([
          fetch("/api/integrations/github", { headers }),
          fetch("/api/integrations/hackclub", { headers }),
        ])
        const [githubResult, hackClubResult] = await Promise.all([
          githubResponse.json() as Promise<LinkedAccount<{ login: string; display_name?: string | null }> & { error?: string; missing?: string[] }>,
          hackClubResponse.json() as Promise<LinkedAccount<{ email?: string | null; display_name?: string | null }> & { error?: string; missing?: string[] }>,
        ])
        for (const [response, result] of [[githubResponse, githubResult], [hackClubResponse, hackClubResult]] as const) {
          if (!response.ok) {
            const missing = result.missing?.length ? ` Missing: ${result.missing.join(", ")}.` : ""
            throw new Error(`${result.error ?? "Could not load connection status."}${missing}`)
          }
        }
        if (active) {
          setGithub(githubResult)
          setHackClub(hackClubResult)
        }
      } catch (error) {
        if (active) setIntegrationError(error instanceof Error ? error.message : "Could not load connection status.")
      }
    })()
    return () => { active = false }
  }, [getAuthToken, isDemo])

  async function connect(provider: "github" | "hackclub") {
    if (!getAuthToken) return
    setConnecting(provider)
    setIntegrationError("")
    setConnectionNotice("")
    try {
      const token = await getAuthToken()
      if (!token) throw new Error("Your sign-in session has expired. Sign in again and retry.")
      const response = await fetch(`/api/integrations/${provider}/connect`, {
        headers: { accept: "application/json", authorization: `Bearer ${token}` },
      })
      const result = await response.json() as { authorizationUrl?: string; error?: string; missing?: string[] }
      if (!response.ok || !result.authorizationUrl) {
        const missing = result.missing?.length ? ` Missing: ${result.missing.join(", ")}.` : ""
        throw new Error(`${result.error ?? `Could not start ${provider} connection.`}${missing}`)
      }
      const destination = new URL(result.authorizationUrl)
      const host = provider === "github" ? "github.com" : "auth.hackclub.com"
      if (destination.protocol !== "https:" || destination.hostname !== host) {
        throw new Error("The server returned an invalid provider authorization URL.")
      }
      window.location.assign(destination.toString())
    } catch (error) {
      setIntegrationError(error instanceof Error ? error.message : `Could not connect ${provider}.`)
      setConnecting("")
    }
  }

  async function disconnect(provider: "github" | "hackclub") {
    if (!getAuthToken) return
    setIntegrationError("")
    try {
      const token = await getAuthToken()
      if (!token) throw new Error("Your sign-in session has expired. Sign in again.")
      const response = await fetch(`/api/integrations/${provider}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        const result = await response.json() as { error?: string }
        throw new Error(result.error ?? `Could not disconnect ${provider}.`)
      }
      if (provider === "github") setGithub({ connected: false, account: null })
      else setHackClub({ connected: false, account: null })
    } catch (error) {
      setIntegrationError(error instanceof Error ? error.message : `Could not disconnect ${provider}.`)
    }
  }

  function isConnected(name: string) {
    if (isDemo) return Boolean(connected[name])
    return name === "GitHub" ? Boolean(github?.connected) : name === "Hack Club" && Boolean(hackClub?.connected)
  }

  return (
    <div>
      <PageIntro
        eyebrow="Your tools, together"
        title="Integrations"
        description={isDemo
          ? "Preview account connections and editor integrations. Demo controls do not contact external services."
          : "Manage your GitHub and Hack Club account links and editor integrations."}
      />
      {(isDemo || integrationError || connectionNotice) && (
        <Panel className="mb-7 flex items-start gap-3 border-phosphor/15 bg-phosphor/[0.04] p-4">
          <Shield className="mt-0.5 size-4 shrink-0 text-phosphor" />
          <p role={integrationError ? "alert" : connectionNotice ? "status" : undefined} className="text-xs leading-relaxed text-paper/65">
            {integrationError || connectionNotice || "Connections shown here are sample states only. OAuth and account data are not used in demo mode."}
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
          const provider = name === "GitHub" ? "github" : "hackclub"
          const isProvider = name === "GitHub" || name === "Hack Club"
          const active = isConnected(name)
          const accountName = name === "GitHub" ? github?.account?.login : hackClub?.account?.display_name
          return (
            <article key={name} className="flex items-center gap-4 border-b border-white/10 py-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-paper/75"><Icon className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm text-paper/90">{name}</h3>
                  <span className="font-mono text-[8px] tracking-wider text-paper/40 uppercase">{type}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-paper/50">{detail}</p>
                <p className={`mt-2 text-[10px] ${active ? "text-phosphor" : "text-paper/40"}`}>
                  <span className={`mr-1 inline-block size-1 rounded-full ${active ? "bg-phosphor" : "bg-paper/35"}`} />
                  {active
                    ? `Connected${accountName ? ` · ${name === "GitHub" ? "@" : ""}${accountName}` : isDemo ? " · demo" : ""}`
                    : !isDemo && isProvider && (name === "GitHub" ? !github : !hackClub)
                      ? "Checking connection…"
                      : isDemo
                        ? "Not connected · demo"
                        : isProvider
                          ? "Not connected"
                          : "Provider / editor setup"}
                </p>
              </div>
              {isProvider ? (
                isDemo ? (
                  <button type="button" onClick={() => onToggle(name)} className={active ? "workspace-button-quiet shrink-0" : "workspace-button-primary shrink-0"}>
                    {active ? "Disconnect" : "Connect"}
                  </button>
                ) : active ? (
                  <button type="button" onClick={() => void disconnect(provider)} className="workspace-button-quiet shrink-0">
                    Disconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void connect(provider)}
                    disabled={Boolean(connecting)}
                    className="workspace-button-primary shrink-0 disabled:cursor-wait disabled:opacity-60"
                  >
                    {connecting === provider ? <LoaderCircle className="size-3.5 animate-spin" /> : null}
                    {connecting === provider ? "Connecting" : "Connect"}
                  </button>
                )
              ) : (
                <span className="shrink-0 text-[10px] text-paper/35">
                  {isDemo ? (
                    <button type="button" onClick={() => onToggle(name)} className="workspace-text-link">
                      {active ? "Disconnect" : "Connect"}
                    </button>
                  ) : "Managed separately"}
                </span>
              )}
            </article>
          )
        })}
      </div>
      {!isDemo && workTokenManager}
      <Panel className="mt-8 flex items-center gap-3 p-4">
        <Clock3 className="size-4 shrink-0 text-copper" />
        <p className="text-xs text-paper/55">Work Tokens authorize heartbeat uploads. They are stored as hashes and shown only once when created.</p>
      </Panel>
    </div>
  )
}
