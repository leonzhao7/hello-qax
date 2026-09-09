import { NavLink } from "react-router-dom"
import { AppWindow, Boxes, LayoutDashboard, Radar, Settings, ShieldAlert } from "lucide-react"
import { SEVERITY_DIST } from "@/data/mock"
import { cn } from "@/lib/utils"

export const NAV_ITEMS = [
  { to: "/", label: "总览", en: "Overview", icon: LayoutDashboard },
  { to: "/components", label: "组件库", en: "Components", icon: Boxes },
  { to: "/vulnerabilities", label: "漏洞库", en: "Vulnerabilities", icon: ShieldAlert, badge: SEVERITY_DIST[0].count },
  { to: "/applications", label: "项目管理", en: "Applications", icon: AppWindow },
  { to: "/settings", label: "系统配置", en: "Settings", icon: Settings },
]

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-[224px] flex-col border-r border-line bg-surface/70 backdrop-blur-xl">
      {/* brand */}
      <div className="flex h-14 items-center gap-3 border-b border-line px-5">
        <div className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-accent">
          <Radar className="h-4 w-4 text-accent-ink" strokeWidth={2.4} />
        </div>
        <div className="leading-none">
          <p className="font-display text-[15px] font-bold tracking-mega text-foreground">VULNGRID</p>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.24em] text-faint">
            Java Defense Grid
          </p>
        </div>
      </div>

      {/* nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <p className="mb-2 px-3 font-mono text-[9px] uppercase tracking-[0.24em] text-faint">
          Defense Modules
        </p>
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              cn(
                "group relative flex items-center gap-3 rounded-md px-3 py-2.5 transition-all duration-200",
                isActive
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:bg-foreground/[0.04] hover:text-foreground",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-accent" />
                )}
                <item.icon className={cn("h-4 w-4 shrink-0", isActive && "text-accent")} />
                <span className="text-sm font-medium">{item.label}</span>
                {!item.badge && (
                  <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.14em] text-faint opacity-0 transition-opacity group-hover:opacity-100">
                    {item.en}
                  </span>
                )}
                {item.badge ? (
                  <span className="tnum ml-auto rounded-full border border-critical/30 bg-critical/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-critical">
                    {item.badge}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* footer status */}
      <div className="border-t border-line px-4 py-4">
        <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-faint">Grid Status</p>
        <div className="mt-2.5 flex items-center gap-2">
          <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-safe" />
          <span className="font-mono text-[11px] text-muted">全部防御节点在线</span>
        </div>
        <div className="mt-3">
          <div className="flex items-baseline justify-between font-mono text-[10px] text-faint">
            <span>本周扫描</span>
            <span className="tnum">128 / 130</span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
            <div className="h-full w-[98%] rounded-full bg-accent" />
          </div>
        </div>
      </div>
    </aside>
  )
}
