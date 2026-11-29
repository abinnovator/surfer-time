import { createContext, useContext, useState, type ReactNode } from "react"

type WaitlistContextValue = {
  open: boolean
  setOpen: (open: boolean) => void
}

const WaitlistContext = createContext<WaitlistContextValue | null>(null)

export function WaitlistProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <WaitlistContext.Provider value={{ open, setOpen }}>
      {children}
    </WaitlistContext.Provider>
  )
}

export function useWaitlist() {
  const value = useContext(WaitlistContext)
  if (!value) {
    throw new Error("useWaitlist must be used within WaitlistProvider")
  }
  return value
}
