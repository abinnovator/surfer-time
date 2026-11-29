const steps = [
  {
    n: "01",
    title: "Install once. Leave it running.",
    body: "Surfer Time watches activity in the tools you already use. There is no timer to start, and no ritual at the end of the day.",
  },
  {
    n: "02",
    title: "Work the way you actually work.",
    body: "Hands-on coding, prompting, reading a model, reviewing a patch, playtesting a build. Each stretch is classified as it happens.",
  },
  {
    n: "03",
    title: "See the effort behind the project.",
    body: "Analytics stay tied to the repo, not to a vanity streak. You get a picture of where the week went, without exporting a spreadsheet.",
  },
]

export function HowItWorks() {
  return (
    <section
      id="about"
      className="relative z-10 mx-auto max-w-5xl px-5 py-16 sm:py-24"
    >
      <p className="font-mono text-[11px] tracking-[0.2em] text-phosphor uppercase">
        How it works
      </p>
      <h2 className="font-display mt-3 max-w-2xl text-4xl leading-tight text-paper sm:text-5xl">
        Tracking that stays out of the way.
      </h2>

      <ol className="mt-12 divide-y divide-copper/20 border-y border-copper/20">
        {steps.map((step) => (
          <li
            key={step.n}
            className="grid gap-4 py-8 sm:grid-cols-[5rem_1fr] sm:gap-8"
          >
            <span className="font-display text-3xl italic text-copper">{step.n}</span>
            <div>
              <h3 className="font-display text-2xl text-paper sm:text-[1.7rem]">
                {step.title}
              </h3>
              <p className="mt-2 max-w-xl text-paper/75">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
