import { Separator } from "@/components/ui/separator"
import { WaitlistButton } from "@/components/landing/WaitlistDialog"

export function FinalCta() {
  return (
    <section className="relative z-10 mx-auto max-w-5xl px-5 pb-10 pt-8 sm:pb-16">
      <Separator className="mb-12 bg-copper/25" />
      <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
        <div>
          <h2 className="font-display phosphor-glow text-5xl leading-none text-paper sm:text-7xl md:text-8xl">
            Surfer Time.
          </h2>
          <p className="mt-4 max-w-md text-paper/75">
            Track effort, not just keystrokes. A quieter record of how
            software actually gets made.
          </p>
        </div>
        <WaitlistButton className="h-11 rounded-full px-6" />
      </div>

      <div className="mt-16 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { k: "Product", v: "Time tracking for AI-native teams" },
          { k: "Status", v: "Private waitlist" },
          { k: "Focus", v: "Effort, not surveillance" },
          { k: "Contact", v: "hello@surfertime.dev" },
        ].map((cell) => (
          <div key={cell.k} className="panel min-h-[110px] rounded-[1.5rem] p-5">
            <p className="font-mono text-[11px] tracking-[0.16em] text-copper uppercase">
              {cell.k}
            </p>
            <p className="mt-3 text-sm text-paper/85">{cell.v}</p>
          </div>
        ))}
      </div>

      <p className="mt-10 text-xs text-muted-foreground">
        Surfer Time, 2026. Built for people who still write code by hand,
        even when a model is in the room.
      </p>
    </section>
  )
}
