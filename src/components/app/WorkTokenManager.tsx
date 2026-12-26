import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Copy, LoaderCircle, Trash2, Zap } from "lucide-react"
import { Eyebrow, Panel, type AuthTokenGetter } from "./shared"

type WorkTokenRecord = {
  id: string
  name: string
  token_prefix: string
  created_at: string
  last_used_at: string | null
}

export const WorkTokenManager = ({ getAuthToken }: { getAuthToken: AuthTokenGetter }) => {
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

