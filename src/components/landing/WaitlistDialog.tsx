import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useWaitlist } from "@/lib/waitlist"

export function WaitlistDialog() {
  const { open, setOpen } = useWaitlist()
  const [email, setEmail] = useState("")
  const [submitted, setSubmitted] = useState(false)

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!email.trim()) return
    setSubmitted(true)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setSubmitted(false)
          setEmail("")
        }
      }}
    >
      <DialogContent className="border-copper/30 bg-popover sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">
            {submitted ? "You are on the list." : "Join the waitlist"}
          </DialogTitle>
          <DialogDescription>
            {submitted
              ? "We will write when a private build is ready. No noise in the meantime."
              : "Surfer Time is opening slowly. Leave an email and we will invite you when a seat is free."}
          </DialogDescription>
        </DialogHeader>
        {submitted ? (
          <DialogFooter className="border-copper/20 bg-transparent">
            <Button type="button" onClick={() => setOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="waitlist-email">Work email</Label>
              <Input
                id="waitlist-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@studio.dev"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-10 bg-background/60"
              />
            </div>
            <DialogFooter className="border-copper/20 bg-transparent">
              <Button type="submit" className="w-full sm:w-auto">
                Request a seat
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function WaitlistButton({
  className,
  children = "Join waitlist",
}: {
  className?: string
  children?: string
}) {
  const { setOpen } = useWaitlist()
  return (
    <Button className={className} onClick={() => setOpen(true)}>
      {children}
    </Button>
  )
}
