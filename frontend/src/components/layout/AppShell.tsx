import { useState } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { Sidebar } from "@/components/layout/Sidebar"
import { Topbar, SearchOverlay } from "@/components/layout/Topbar"

export function AppShell() {
  const location = useLocation()
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <div className="noise min-h-screen">
      {/* backdrop layers */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-grid opacity-70" />
        <div
          className="absolute -top-40 left-1/4 h-[480px] w-[680px] rounded-full blur-[140px]"
          style={{ background: "var(--glow)" }}
        />
        <div
          className="absolute bottom-0 right-0 h-[380px] w-[560px] rounded-full blur-[160px]"
          style={{ background: "var(--accent-soft)" }}
        />
      </div>

      <Sidebar />

      <div className="pl-[224px]">
        <Topbar onOpenSearch={() => setSearchOpen(true)} />
        <main className="mx-auto max-w-[1440px] px-6 pb-24 pt-8">
          <div key={location.pathname} className="animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
