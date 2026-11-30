import { Menu } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "@/components/ui/navigation-menu"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { WaitlistButton } from "@/components/landing/WaitlistDialog"

const links = [
  { href: "#about", label: "About" },
  { href: "#product", label: "Product" },
  { href: "#features", label: "Features" },
  { href: "#privacy", label: "Privacy" },
]

export function SiteNav({ onNavigate }: { onNavigate: (path: string) => void }) {
  function openDashboard(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate("/app")
  }

  return (
    <header className="relative z-20 flex justify-center px-4 pt-5 sm:pt-7">
      <div className="flex w-full max-w-3xl items-center justify-between gap-3 rounded-full border border-copper/25 bg-paper/95 px-3 py-1.5 text-background shadow-[0_8px_30px_rgb(12_8_10_/_35%)] backdrop-blur-sm sm:px-4">
        <a
          href="#top"
          className="flex items-center gap-2 rounded-full px-2 py-1 text-sm font-medium tracking-tight"
        >
          <span className="grid size-5 place-items-center rounded-[5px] bg-plum">
            <span className="block h-2 w-2 rounded-[2px] bg-phosphor" />
          </span>
          Surfer Time
        </a>

        <NavigationMenu className="hidden md:flex">
          <NavigationMenuList className="gap-1">
            {links.map((link) => (
              <NavigationMenuItem key={link.href}>
                <NavigationMenuLink
                  href={link.href}
                  className="rounded-full px-3 py-1.5 text-sm text-background/70 hover:bg-transparent hover:text-background"
                >
                  {link.label}
                </NavigationMenuLink>
              </NavigationMenuItem>
            ))}
          </NavigationMenuList>
        </NavigationMenu>

        <div className="flex items-center gap-1">
          <a
            href="/app"
            onClick={openDashboard}
            className="hidden rounded-full px-3 py-1.5 text-sm text-background/70 transition-colors hover:text-background lg:inline-flex"
          >
            Dashboard
          </a>
          <WaitlistButton className="hidden h-8 rounded-full bg-background px-4 text-paper hover:bg-background/90 md:inline-flex" />
          <Sheet>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-background hover:bg-background/10 md:hidden"
                  aria-label="Open menu"
                />
              }
            >
              <Menu />
            </SheetTrigger>
            <SheetContent
              side="right"
              className="border-copper/30 bg-popover text-paper"
            >
              <SheetHeader>
                <SheetTitle className="font-display text-xl font-normal">
                  Surfer Time
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4">
                {links.map((link) => (
                  <SheetClose
                    key={link.href}
                    render={
                      <a
                        href={link.href}
                        className="rounded-xl px-3 py-3 text-base text-paper/80 hover:bg-muted hover:text-paper"
                      />
                    }
                  >
                    {link.label}
                  </SheetClose>
                ))}
                <SheetClose
                  render={
                    <a
                      href="/app"
                      onClick={openDashboard}
                      className="rounded-xl px-3 py-3 text-base text-paper/80 hover:bg-muted hover:text-paper"
                    />
                  }
                >
                  Open dashboard demo
                </SheetClose>
              </nav>
              <div className="px-4 pt-2">
                <WaitlistButton className="w-full rounded-full" />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
