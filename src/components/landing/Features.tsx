import { Brain, GitMerge, LineChart, Shield } from "lucide-react"

const features = [
  {
    n: "1",
    title: "AI-Native",
    icon: Brain,
    body: "Prompting, reading model output, and accepting patches are first-class activity, not a footnote next to keystrokes.",
  },
  {
    n: "2",
    title: "Privacy-first",
    icon: Shield,
    body: "Classification happens locally. Source is not uploaded. You decide what leaves the machine, and when it is deleted.",
  },
  {
    n: "3",
    title: "Effort-aware",
    icon: LineChart,
    body: "Hands-on development, review, and testing sit beside AI-assisted time so a project report matches the real week.",
  },
  {
    n: "4",
    title: "Integrations",
    icon: GitMerge,
    body: "Editors, terminals, browsers, and git remotes. Activity is grouped by project without a second timesheet app.",
  },
]

export function Features() {
  return (
    <section
      id="features"
      className="relative z-10 mx-auto max-w-5xl px-5 py-16 sm:py-24"
    >
      <p className="font-mono text-[11px] tracking-[0.2em] text-phosphor uppercase">
        Features
      </p>
      <h2 className="font-display mt-3 max-w-xl text-4xl leading-tight text-paper sm:text-5xl">
        Built for how software is made now.
      </h2>

      <div className="mt-12 grid gap-3 md:grid-cols-2">
        {features.map((feature) => (
          <article
            key={feature.n}
            className="panel group rounded-[1.7rem] p-6 transition-colors hover:bg-plum"
          >
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-display text-3xl italic text-copper">
                {feature.n}. {feature.title}
              </p>
              <feature.icon
                className="size-5 shrink-0 text-phosphor/80"
                aria-hidden
              />
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-paper/75">
              {feature.body}
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}
