import { Diamond } from "lucide-react"
import { VULNERABILITIES } from "@/data/mock"
import { SEVERITY_META } from "@/lib/utils"

function TickerItem({ cve }: { cve: (typeof VULNERABILITIES)[number] }) {
  const color = SEVERITY_META[cve.severity].color
  return (
    <div className="flex items-center gap-3 px-6">
      <span className="font-mono text-xs font-semibold text-foreground">{cve.id}</span>
      <span className="h-3 w-px bg-line-strong" />
      <span className="font-mono text-xs text-muted">{cve.componentName}</span>
      <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color }}>
        CVSS {cve.cvss.toFixed(1)}
      </span>
      {cve.exploitAvailable && (
        <span className="font-mono text-[10px] uppercase tracking-wider text-critical">EXPLOIT</span>
      )}
      <Diamond className="h-2 w-2 text-faint" fill="currentColor" />
    </div>
  )
}

/** 顶部 CVE 情报跑马灯：仅滚动严重 + 可利用条目 */
export function CveTicker() {
  const feed = VULNERABILITIES.filter((v) => v.severity === "critical" || v.exploitAvailable)
  const loop = [...feed, ...feed]

  return (
    <div className="group relative flex items-stretch overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex shrink-0 items-center gap-2 border-r border-line bg-accent px-4 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-accent-ink">
        <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-accent-ink" />
        Live Intel
      </div>
      <div className="relative flex-1 overflow-hidden py-2.5">
        <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused]">
          {loop.map((cve, i) => (
            <TickerItem key={`${cve.id}-${i}`} cve={cve} />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-surface to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-surface to-transparent" />
      </div>
    </div>
  )
}
