import BlurText from "@/components/BlurText"
import SplitText from "@/components/SplitText"
import { WaitlistButton } from "@/components/landing/WaitlistDialog"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export function Hero({ onNavigate }: { onNavigate: (path: string) => void }) {
  function openDashboard(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate("/app")
  }

  return (
    <section
      id="top"
      className="relative z-10 mx-auto flex max-w-5xl flex-col items-center px-5 pb-10 pt-16 text-center sm:pt-24"
    >
      <SplitText
        text="Track effort, not just keystrokes."
        tag="h1"
        splitType="words"
        delay={80}
        duration={0.9}
        className="font-display phosphor-glow max-w-[14ch] text-[2.6rem] leading-[1.05] text-paper sm:text-6xl md:text-7xl"
        textAlign="center"
      />

      <BlurText
        text="Surfer Time helps developers understand how they work. Track coding, AI-assisted development, reviewing, and testing in one place."
        animateBy="words"
        delay={40}
        className="mt-6 max-w-xl justify-center text-center text-base leading-relaxed text-paper/80 sm:text-lg"
      />

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <WaitlistButton className="h-10 rounded-full px-5" />
        <a
          href="/app"
          onClick={openDashboard}
          className="inline-flex h-10 items-center rounded-full border border-copper/35 px-5 text-sm text-paper/80 transition-colors hover:border-phosphor/50 hover:text-paper"
        >
          Open dashboard demo
        </a>
      </div>

      <p className="font-display mt-16 max-w-lg text-2xl leading-snug text-paper/90 italic sm:text-[1.7rem]">
        AI has changed the way we work. In this generation, how do we track the
        work we do? The answer is Surfer Time.
      </p>

      <div className="mt-12 grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-[1.1fr_0.9fr] sm:grid-rows-[auto_auto_1fr]">
        <div className="panel min-h-[280px] rounded-[1.7rem] p-6 text-left sm:row-span-3 sm:min-h-[360px]">
          <p className="font-mono text-[11px] tracking-[0.18em] text-phosphor uppercase">
            Today
          </p>
          <p className="font-display mt-3 text-4xl text-paper">7h 48m</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Harbor CLI, focused session
          </p>
          <div className="mt-8 space-y-4">
            {[
              { label: "Hands-on", value: "4h 12m", width: "78%" },
              { label: "AI-assisted", value: "1h 48m", width: "42%" },
              { label: "Reviewing", value: "52m", width: "22%" },
              { label: "Testing", value: "41m", width: "18%" },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1.5 flex justify-between text-xs text-paper/70">
                  <span>{row.label}</span>
                  <span className="font-mono">{row.value}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-background/50">
                  <div
                    className="h-full rounded-full bg-phosphor/80"
                    style={{ width: row.width }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel flex min-h-[120px] flex-col justify-between rounded-[1.7rem] p-5 text-left">
          <p className="text-sm text-paper/70">Classification stays on device.</p>
          <p className="font-display text-2xl italic text-paper">
            Effort, labelled without a timesheet.
          </p>
        </div>

        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                className="panel flex min-h-[72px] w-full items-center justify-center rounded-full px-6 text-paper"
              />
            }
          >
            Used by: 0+ users
          </TooltipTrigger>
          <TooltipContent className="bg-paper text-background">
            Early access. The counter stays honest.
          </TooltipContent>
        </Tooltip>

        <div className="panel min-h-[140px] rounded-[1.7rem] p-5 text-left">
          <p className="font-mono text-[11px] tracking-[0.18em] text-copper uppercase">
            Last session
          </p>
          <p className="mt-3 text-sm leading-relaxed text-paper/80">
            38 minutes reading model output, then 22 minutes rewriting tests
            by hand. Surfer Time kept those apart.
          </p>
        </div>
      </div>
    </section>
  )
}
