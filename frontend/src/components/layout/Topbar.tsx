import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Bell, Moon, Search, Sun } from "lucide-react"
import { NAV_ITEMS } from "@/components/layout/Sidebar"
import { COMPONENTS, VULNERABILITIES } from "@/data/mock"
import { useTheme } from "@/hooks/useTheme"
import { useToast } from "@/components/ui/toast"
import { cn } from "@/lib/utils"

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const pad = (n: number) => String(n).padStart(2, "0")
  return (
    <div className="hidden items-center gap-2 font-mono text-xs text-muted md:flex">
      <span className="tnum text-foreground">
        {pad(now.getHours())}:{pad(now.getMinutes())}:{pad(now.getSeconds())}
      </span>
      <span className="text-faint">UTC+8</span>
    </div>
  )
}

function ThemeToggle() {
  const { theme, toggle } = useTheme()
  return (
    <button
      onClick={toggle}
      aria-label="切换主题"
      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-line bg-surface text-muted transition-all hover:border-line-strong hover:text-foreground"
    >
      <span
        key={theme}
        className="flex animate-icon-in"
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </span>
    </button>
  )
}

interface SearchHit {
  id: string
  label: string
  sub: string
  group: string
  to: string
}

function useSearchHits(query: string): SearchHit[] {
  const q = query.trim().toLowerCase()
  const pages: SearchHit[] = NAV_ITEMS.map((n) => ({
    id: n.to,
    label: n.label,
    sub: n.en,
    group: "页面",
    to: n.to,
  }))
  if (!q) return pages.slice(0, 4)
  const comps: SearchHit[] = COMPONENTS.filter(
    (c) => c.name.toLowerCase().includes(q) || c.groupId.toLowerCase().includes(q),
  )
    .slice(0, 5)
    .map((c) => ({ id: c.id, label: c.name, sub: c.groupId, group: "组件", to: `/components?focus=${c.id}` }))
  const vulns: SearchHit[] = VULNERABILITIES.filter(
    (v) => v.id.toLowerCase().includes(q) || v.title.toLowerCase().includes(q),
  )
    .slice(0, 5)
    .map((v) => ({ id: v.id, label: v.id, sub: v.title, group: "漏洞", to: `/vulnerabilities?focus=${v.id}` }))
  return [...pages.filter((p) => p.label.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)), ...comps, ...vulns].slice(0, 9)
}

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("")
  const hits = useSearchHits(query)

  useEffect(() => {
    if (open) setQuery("")
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[80] animate-fade-in bg-black/55 px-4 pt-[14vh] backdrop-blur-[6px]"
      onClick={onClose}
    >
      <div
        className="animate-overlay-in mx-auto w-full max-w-[560px] overflow-hidden rounded-lg border border-line-strong bg-surface shadow-2xl shadow-black/50"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 shrink-0 text-faint" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && onClose()}
            placeholder="搜索组件 / CVE 编号 / 模块页面..."
            className="h-12 w-full bg-transparent font-mono text-sm text-foreground placeholder:text-faint outline-none"
          />
          <kbd className="shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-faint">
            ESC
          </kbd>
        </div>
        <div className="max-h-[320px] overflow-y-auto p-2">
          {hits.length === 0 && (
            <p className="px-4 py-10 text-center font-mono text-xs text-faint">
              未检索到匹配结果
            </p>
          )}
          {hits.map((h) => (
            <SearchRow key={`${h.group}-${h.id}`} hit={h} onClose={onClose} />
          ))}
        </div>
      </div>
    </div>
  )
}
function SearchRow({ hit, onClose }: { hit: SearchHit; onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <button
      onClick={() => {
        onClose()
        navigate(hit.to)
      }}
      className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-accent-soft"
    >
      <span className="w-8 shrink-0 rounded border border-line px-1 py-0.5 text-center font-mono text-[9px] uppercase text-faint">
        {hit.group.slice(0, 2)}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-mono text-xs font-medium text-foreground">{hit.label}</span>
        {hit.sub && <span className="block truncate text-[11px] text-faint">{hit.sub}</span>}
      </span>
      <span className={cn("ml-auto font-mono text-[10px] uppercase text-faint")}>{hit.group}</span>
    </button>
  )
}

export function Topbar({ onOpenSearch }: { onOpenSearch: () => void }) {
  const location = useLocation()
  const toast = useToast()
  const current = NAV_ITEMS.find(
    (n) => (n.to === "/" ? location.pathname === "/" : location.pathname.startsWith(n.to)),
  )

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        onOpenSearch()
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onOpenSearch])

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-background/80 px-6 backdrop-blur-xl">
      <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-faint">
        <span className="h-1.5 w-1.5 bg-accent" />
        {current?.en ?? "Overview"}
      </span>

      <button
        onClick={onOpenSearch}
        className="ml-4 hidden h-9 w-[300px] cursor-pointer items-center gap-2.5 rounded-md border border-line bg-surface px-3 text-left transition-colors hover:border-line-strong md:flex"
      >
        <Search className="h-3.5 w-3.5 text-faint" />
        <span className="flex-1 font-mono text-xs text-faint">搜索组件 / CVE / 应用...</span>
        <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-faint">
          ⌘K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-2.5">
        <Clock />
        <button
          onClick={() => toast("3 条未读风险通报已转入情报中心", "info")}
          aria-label="通知"
          className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-line bg-surface text-muted transition-all hover:border-line-strong hover:text-foreground"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-critical" />
        </button>
        <ThemeToggle />
        <div className="ml-1 flex h-8 w-8 items-center justify-center rounded-md bg-accent font-mono text-[11px] font-bold text-accent-ink">
          VG
        </div>
      </div>
    </header>
  )
}
