import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { ClerkProvider } from "@clerk/react"
import { TooltipProvider } from "@/components/ui/tooltip"
import App from "./App.tsx"
import "./index.css"

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TooltipProvider delay={200}>
      {publishableKey ? (
        <ClerkProvider publishableKey={publishableKey}>
          <App authEnabled />
        </ClerkProvider>
      ) : (
        <App authEnabled={false} />
      )}
    </TooltipProvider>
  </StrictMode>
)
