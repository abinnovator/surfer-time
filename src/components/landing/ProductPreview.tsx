import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const sessions = [
  {
    time: "09:14",
    project: "Harbor CLI",
    kind: "Hands-on",
    duration: "1h 22m",
    note: "Parser rewrite, no model in the loop",
  },
  {
    time: "11:02",
    project: "Harbor CLI",
    kind: "AI-assisted",
    duration: "38m",
    note: "Prompting, reading diffs, accepting 2 of 7 patches",
  },
  {
    time: "13:41",
    project: "Docs pass",
    kind: "Reviewing",
    duration: "52m",
    note: "Reading generated API notes before merge",
  },
  {
    time: "15:08",
    project: "Playtest",
    kind: "Testing",
    duration: "41m",
    note: "Manual flows against the staging binary",
  },
]

const week = [
  { day: "Mon", hands: 52, ai: 22, review: 14, test: 12 },
  { day: "Tue", hands: 40, ai: 28, review: 18, test: 8 },
  { day: "Wed", hands: 61, ai: 16, review: 10, test: 13 },
  { day: "Thu", hands: 48, ai: 24, review: 20, test: 8 },
  { day: "Fri", hands: 33, ai: 30, review: 16, test: 21 },
]

function MixBar({
  hands,
  ai,
  review,
  test,
}: {
  hands: number
  ai: number
  review: number
  test: number
}) {
  const total = hands + ai + review + test
  return (
    <div className="flex h-36 w-7 flex-col-reverse overflow-hidden rounded-full bg-background/50">
      <div className="bg-phosphor" style={{ height: `${(hands / total) * 100}%` }} />
      <div className="bg-copper" style={{ height: `${(ai / total) * 100}%` }} />
      <div className="bg-amber" style={{ height: `${(review / total) * 100}%` }} />
      <div className="bg-[#6f8f7a]" style={{ height: `${(test / total) * 100}%` }} />
    </div>
  )
}

function Legend() {
  return (
    <ul className="mt-6 grid grid-cols-2 gap-2 text-xs text-paper/75">
      <li className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-phosphor" /> Hands-on
      </li>
      <li className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-copper" /> AI-assisted
      </li>
      <li className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-amber" /> Reviewing
      </li>
      <li className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-[#6f8f7a]" /> Testing
      </li>
    </ul>
  )
}

function SessionList() {
  return (
    <div className="rounded-[1.3rem] bg-background/40 p-2">
      <div className="grid grid-cols-[auto_1fr_auto] gap-x-3 px-3 py-2 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
        <span>When</span>
        <span>Session</span>
        <span>Time</span>
      </div>
      {sessions.map((session) => (
        <article
          key={session.time}
          className="grid grid-cols-[auto_1fr_auto] items-start gap-x-3 rounded-xl px-3 py-3 hover:bg-paper/5"
        >
          <span className="font-mono text-xs text-phosphor">{session.time}</span>
          <div>
            <p className="text-sm text-paper">
              {session.project}
              <span className="text-muted-foreground"> · {session.kind}</span>
            </p>
            <p className="mt-0.5 text-xs text-paper/60">{session.note}</p>
          </div>
          <span className="font-mono text-xs text-paper/80">{session.duration}</span>
        </article>
      ))}
    </div>
  )
}

export function ProductPreview() {
  return (
    <section
      id="product"
      className="relative z-10 mx-auto max-w-5xl px-5 py-16 sm:py-24"
    >
      <p className="font-mono text-[11px] tracking-[0.2em] text-phosphor uppercase">
        Product
      </p>
      <h2 className="font-display mt-3 max-w-xl text-4xl leading-tight text-paper sm:text-5xl">
        A dashboard that reads like a workday, not a timesheet.
      </h2>
      <p className="mt-4 max-w-xl text-paper/75">
        Passive tracking for coding, AI-assisted stretches, review, and
        playtesting. One project view. No start button.
      </p>

      <Tabs defaultValue="today" className="mt-10">
        <Card className="panel rounded-[1.8rem] border-0 bg-plum/80 ring-copper/20">
          <CardHeader className="flex-col items-start gap-4 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <div>
              <CardTitle className="font-display text-2xl font-normal">
                Harbor CLI
              </CardTitle>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                week of 24 Nov 2026
              </p>
            </div>
            <TabsList className="rounded-full bg-background/40">
              <TabsTrigger value="today" className="rounded-full px-3">
                Today
              </TabsTrigger>
              <TabsTrigger value="week" className="rounded-full px-3">
                Week
              </TabsTrigger>
              <TabsTrigger value="mix" className="rounded-full px-3">
                Mix
              </TabsTrigger>
            </TabsList>
          </CardHeader>
          <CardContent className="px-5 pb-6 sm:px-7">
            <TabsContent value="today" className="mt-0">
              <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
                <div>
                  <p className="text-sm text-paper/70">Thursday, live</p>
                  <p className="font-display mt-2 text-5xl text-paper">7h 48m</p>
                  <p className="mt-2 text-sm text-paper/65">
                    54% hands-on. The rest is model time, reading, and a
                    playtest after lunch.
                  </p>
                  <Legend />
                </div>
                <SessionList />
              </div>
            </TabsContent>
            <TabsContent value="week" className="mt-0">
              <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
                <div>
                  <p className="text-sm text-paper/70">Effort mix</p>
                  <div className="mt-5 flex items-end justify-between gap-3">
                    {week.map((day) => (
                      <div key={day.day} className="flex flex-col items-center gap-2">
                        <MixBar {...day} />
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {day.day}
                        </span>
                      </div>
                    ))}
                  </div>
                  <Legend />
                </div>
                <SessionList />
              </div>
            </TabsContent>
            <TabsContent value="mix" className="mt-0">
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { label: "Hands-on development", value: "18h 12m", share: "51%" },
                  { label: "AI-assisted development", value: "8h 04m", share: "23%" },
                  { label: "Reviewing AI output", value: "5h 21m", share: "15%" },
                  { label: "Testing and playtesting", value: "3h 58m", share: "11%" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-[1.3rem] bg-background/40 p-5"
                  >
                    <p className="text-sm text-paper/70">{item.label}</p>
                    <p className="font-display mt-2 text-3xl text-paper">
                      {item.value}
                    </p>
                    <p className="mt-1 font-mono text-xs text-phosphor">
                      {item.share} of the week
                    </p>
                  </div>
                ))}
              </div>
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </section>
  )
}
