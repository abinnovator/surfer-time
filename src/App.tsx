import CRTWarp from "@/components/CRTWarp"
import { Features } from "@/components/landing/Features"
import { FinalCta } from "@/components/landing/FinalCta"
import { Hero } from "@/components/landing/Hero"
import { HowItWorks } from "@/components/landing/HowItWorks"
import { Privacy } from "@/components/landing/Privacy"
import { ProductPreview } from "@/components/landing/ProductPreview"
import { SiteNav } from "@/components/landing/SiteNav"
import { WaitlistDialog } from "@/components/landing/WaitlistDialog"
import { WaitlistProvider } from "@/lib/waitlist"

export default function App() {
  return (
    <WaitlistProvider>
      <div className="min-h-svh bg-[#0c080a] p-2 sm:p-3 md:p-4">
        <div className="relative min-h-[calc(100svh-1rem)] overflow-hidden rounded-[1.6rem] border border-copper/20 bg-background sm:min-h-[calc(100svh-1.5rem)] sm:rounded-[2rem] md:min-h-[calc(100svh-2rem)] md:rounded-[2.4rem]">
          <div className="pointer-events-none absolute inset-0 z-0">
            <CRTWarp
              className="h-full w-full"
              color="#c6cf72"
              backgroundColor="#110c10"
              speed={0.28}
              waveAmplitude={0.18}
              waveFrequency={1.6}
              curvature={0.18}
              scanlineStrength={0.45}
              scanlineFrequency={220}
              mask="aperture"
              maskStrength={0.22}
              bloom={1.1}
              noise={0.08}
              flicker={0.06}
              interference={0.08}
              vignette={0.42}
              brightness={0.72}
              rgbShift={0.002}
              mouseReact
              mouseStrength={0.28}
              changeOnClick={false}
              intro
              fps={30}
              dpr={1}
            />
          </div>
          <div className="crt-glass" />
          <div className="crt-noise" />

          <div className="relative z-10">
            <SiteNav />
            <main>
              <Hero />
              <ProductPreview />
              <HowItWorks />
              <Features />
              <Privacy />
              <FinalCta />
            </main>
          </div>
        </div>
      </div>
      <WaitlistDialog />
    </WaitlistProvider>
  )
}
