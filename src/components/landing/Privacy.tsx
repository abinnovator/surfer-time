const neverCollect = [
  "Raw source code",
  "Keystroke logs",
  "Clipboard contents",
  "Prompt payloads by default",
  "Always-on screenshots",
]

const keepLocal = [
  "Activity class (coding, AI, review, test)",
  "Project and duration",
  "Editor and tool in use",
  "Optional notes you write",
]

export function Privacy() {
  return (
    <section
      id="privacy"
      className="relative z-10 mx-auto max-w-5xl px-5 py-16 sm:py-24"
    >
      <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-phosphor uppercase">
            Privacy
          </p>
          <h2 className="font-display mt-3 text-4xl leading-tight text-paper sm:text-5xl">
            Time tracking that does not need your source.
          </h2>
          <p className="mt-5 max-w-xl text-paper/75">
            Surfer Time is privacy-conscious by default. The point is effort,
            not surveillance. Classification stays on the machine. Cloud sync is
            opt-in, encrypted, and easy to turn off.
          </p>
        </div>

        <div className="grid gap-3">
          <div className="panel rounded-[1.7rem] p-6">
            <p className="font-mono text-[11px] tracking-[0.16em] text-copper uppercase">
              Never collected
            </p>
            <ul className="mt-4 space-y-2 text-sm text-paper/80">
              {neverCollect.map((item) => (
                <li key={item} className="flex gap-3">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-copper" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="panel rounded-[1.7rem] p-6">
            <p className="font-mono text-[11px] tracking-[0.16em] text-phosphor uppercase">
              Kept locally
            </p>
            <ul className="mt-4 space-y-2 text-sm text-paper/80">
              {keepLocal.map((item) => (
                <li key={item} className="flex gap-3">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-phosphor" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
