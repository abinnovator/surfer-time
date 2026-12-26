import { useSession, useSessionList, useUser } from "@clerk/react"
import { useEffect, useState, type FormEvent } from "react"
import { Check, LoaderCircle } from "lucide-react"
import { Eyebrow, PageIntro, Panel } from "./shared"

export const SettingsPage = ({ isDemo }: { isDemo: boolean }) => {
  return isDemo ? <DemoSettingsPage /> : <AccountSettingsPage />
}

const AccountSettingsPage = () => {
  const { isLoaded: userLoaded, user } = useUser()
  const { isLoaded: sessionsLoaded, sessions } = useSessionList()
  const { session: currentSession } = useSession()
  const [name, setName] = useState("")
  const [privacy, setPrivacy] = useState({ sync: false, idle: true, analytics: false })
  const [publicProfile, setPublicProfile] = useState(false)
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!user) return
    setName(user.fullName ?? "")
    const stored = user.unsafeMetadata.surferTimePreferences
    setPublicProfile(user.unsafeMetadata.surferTimeProfilePublic === true)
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
      await currentUser.updateMetadata({
        unsafeMetadata: {
          ...currentUser.unsafeMetadata,
          surferTimePreferences: privacy,
          surferTimeProfilePublic: publicProfile,
        },
      })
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Eyebrow>Public profile</Eyebrow>
            <h2 className="workspace-section-title mt-1">Share your work, if you want</h2>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-paper/55">
              Public profiles show your display name, avatar, tracked project names and durations, and language totals. Email and session details are never included.
            </p>
            {publicProfile && (
              <a href={`/users/${encodeURIComponent(currentUser.id)}`} className="workspace-text-link mt-3">
                View your public profile
              </a>
            )}
          </div>
          <label className="flex cursor-pointer items-center gap-3 text-xs text-paper/75">
            <span>{publicProfile ? "Public" : "Private"}</span>
            <input
              type="checkbox"
              className="workspace-switch"
              checked={publicProfile}
              onChange={(event) => setPublicProfile(event.target.checked)}
              aria-label="Make my Surfer Time profile public"
            />
          </label>
        </div>
      </Panel>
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

const DemoSettingsPage = () => {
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


