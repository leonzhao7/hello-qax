import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowUpRight, Boxes, ChevronRight, GitBranch, ScanLine, Server } from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { PanelHeader, PanelBody } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Modal } from "@/components/ui/modal"
import { RiskRing } from "@/components/shared/RiskRing"
import { SeverityBadge } from "@/components/shared/SeverityBadge"
import { useToast } from "@/components/ui/toast"
import { APPLICATIONS, componentById, vulnsOf, type Application } from "@/data/mock"
import { SEVERITY_META, cn, riskColor, timeAgo, type Severity } from "@/lib/utils"

const ENV_META: Record<Application["env"], { label: string; variant: "critical" | "medium" | "low" }> = {
  production: { label: "生产环境", variant: "critical" },
  staging: { label: "预发环境", variant: "medium" },
  dev: { label: "开发环境", variant: "low" },
}

const HEALTH_META: Record<
  Application["health"],
  { label: string; color: string }
> = {
  critical: { label: "高风险", color: "var(--critical)" },
  "at-risk": { label: "需关注", color: "var(--high)" },
  secure: { label: "安全", color: "var(--safe)" },
}

function StackedVulnBar({ vulns }: { vulns: Application["vulns"] }) {
  const entries: [Severity, number][] = [
    ["critical", vulns.critical],
    ["high", vulns.high],
    ["medium", vulns.medium],
    ["low", vulns.low],
  ]
  const total = entries.reduce((s, [, n]) => s + n, 0) || 1
  return (
    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-line">
      {entries.map(([sev, n]) => (
        <div
          key={sev}
          style={{ width: `${(n / total) * 100}%`, background: SEVERITY_META[sev].color }}
          className="h-full first:rounded-l-full last:rounded-r-full"
        />
      ))}
    </div>
  )
}

function AppCard({ app, onOpen }: { app: Application; onOpen: () => void }) {
  const health = HEALTH_META[app.health]
  const totalVulns = app.vulns.critical + app.vulns.high + app.vulns.medium + app.vulns.low

  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      onClick={onOpen}
      className="group flex cursor-pointer flex-col rounded-lg border border-line bg-surface p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-accent-line hover:shadow-[0_10px_36px_rgba(0,0,0,0.28)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="relative flex h-2.5 w-2.5">
            <span
              className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full opacity-60"
              style={{ background: health.color }}
            />
            <span
              className="relative inline-flex h-2.5 w-2.5 rounded-full"
              style={{ background: health.color }}
            />
          </span>
          <div>
            <h3 className="font-mono text-sm font-bold text-foreground">{app.name}</h3>
            <p className="mt-0.5 text-[11px] text-muted">
              {app.nameZh} · {app.team}
            </p>
          </div>
        </div>
        <RiskRing
          value={app.riskScore}
          color={riskColor(app.riskScore)}
          size={54}
          thickness={4}
          label="RISK"
        />
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Badge variant={ENV_META[app.env].variant} dot>
          {ENV_META[app.env].label}
        </Badge>
        <Badge variant="neutral">
          <GitBranch className="h-3 w-3" />
          {app.runtime.split(" / ")[0]}
        </Badge>
      </div>

      <div className="mt-5">
        <div className="mb-1.5 flex items-baseline justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
          <span className="text-faint">漏洞构成</span>
          <span className="text-muted">
            {totalVulns} 项 · {health.label}
          </span>
        </div>
        <StackedVulnBar vulns={app.vulns} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-md border border-line bg-surface-2/50 px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">组件依赖</p>
          <p className="tnum mt-1 font-mono text-sm font-bold text-foreground">{app.componentCount}</p>
        </div>
        <div className="rounded-md border border-line bg-surface-2/50 px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">最近扫描</p>
          <p className="tnum mt-1 font-mono text-xs font-semibold text-foreground">
            {timeAgo(app.lastScanAt)}
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5">
        <span className="truncate font-mono text-[10px] text-faint">{app.repo}</span>
        <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-accent opacity-0 transition-opacity group-hover:opacity-100">
          依赖详情
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </motion.button>
  )
}

function AppDetail({ app, onClose }: { app: Application | null; onClose: () => void }) {
  const toast = useToast()
  const health = app ? HEALTH_META[app.health] : null

  return (
    <Modal open={!!app} onOpenChange={(o) => !o && onClose()} className="max-w-3xl">
      {app && health && (
        <div className="max-h-[88vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-6 border-b border-line bg-surface-2/60 px-7 py-6 pr-10">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-mono text-xl font-bold text-foreground">{app.name}</h2>
                <Badge variant={ENV_META[app.env].variant} dot>
                  {ENV_META[app.env].label}
                </Badge>
                <Badge variant="neutral">
                  <Server className="h-3 w-3" />
                  {app.runtime}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-muted">
                {app.nameZh} · {app.team} · SBOM 共 {app.componentCount} 个组件
              </p>
            </div>
            <RiskRing
              value={app.riskScore}
              color={riskColor(app.riskScore)}
              size={84}
              thickness={6}
              label="RISK"
            />
          </div>

          <PanelBody className="px-7 py-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "健康状态", value: health.label, color: health.color },
                { label: "严重漏洞", value: app.vulns.critical, color: "var(--critical)" },
                { label: "高危漏洞", value: app.vulns.high, color: "var(--high)" },
                { label: "中低危", value: app.vulns.medium + app.vulns.low, color: "var(--medium)" },
              ].map((m) => (
                <div key={m.label} className="rounded-md border border-line bg-surface-2/50 p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">{m.label}</p>
                  <p className="mt-1.5 font-mono text-lg font-bold" style={{ color: m.color }}>
                    {m.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <PanelHeader
                title="关键依赖 · Key Dependencies"
                icon={<Boxes className="h-3.5 w-3.5" />}
                className="mb-3 rounded-md border px-4"
              />
              <div className="space-y-2">
                {app.dependencies.map((depId) => {
                  const c = componentById(depId)
                  if (!c) return null
                  const direct = vulnsOf(depId)
                  const sev = direct.length > 0 ? direct[0].severity : null
                  return (
                    <div
                      key={depId}
                      className="flex items-center gap-4 rounded-md border border-line bg-surface-2/40 px-4 py-3 transition-colors hover:border-line-strong"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface font-mono text-xs font-bold text-accent">
                        {c.name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-xs font-semibold text-foreground">
                          {c.name}
                        </p>
                        <p className="truncate font-mono text-[10px] text-faint">{c.groupId}</p>
                      </div>
                      <span className="tnum shrink-0 font-mono text-[11px] text-muted">v{c.version}</span>
                      {sev ? (
                        <SeverityBadge severity={sev} />
                      ) : (
                        <Badge variant="safe" dot>
                          无漏洞
                        </Badge>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </PanelBody>

          <div className="flex items-center justify-between gap-3 border-t border-line bg-surface-2/60 px-7 py-4">
            <span className={cn("font-mono text-[11px] text-faint")}>{app.repo}</span>
            <Button onClick={() => toast(`${app.name} 全量扫描已加入队列`)}>
              <ScanLine className="h-3.5 w-3.5" />
              发起全量扫描
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default function ApplicationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [active, setActive] = useState<Application | null>(null)

  const focusId = searchParams.get("focus")
  useEffect(() => {
    if (focusId) {
      const a = APPLICATIONS.find((x) => x.id === focusId)
      if (a) setActive(a)
      setSearchParams({}, { replace: true })
    }
  }, [focusId, setSearchParams])

  const prodExposed = APPLICATIONS.filter((a) => a.env === "production").length
  const highRisk = APPLICATIONS.filter((a) => a.health === "critical").length

  return (
    <div>
      <PageHeader
        kicker="Application Fleet"
        title="应用防线"
        description="以应用为中心收敛风险：SBOM 快照、依赖健康与逐次扫描记录构成防线档案。"
        index="04"
        actions={
          <>
            <Badge variant="neutral" className="h-9 rounded-md px-4 text-xs">
              {APPLICATIONS.length} 个应用 · {prodExposed} 个生产暴露
            </Badge>
            <Badge variant={highRisk > 0 ? "critical" : "safe"} className="h-9 rounded-md px-4 text-xs" dot>
              {highRisk} 个高风险应用
            </Badge>
          </>
        }
      />

      <motion.div layout className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[...APPLICATIONS]
          .sort((a, b) => b.riskScore - a.riskScore)
          .map((app, i) => (
            <motion.div
              key={app.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.05, 0.35), duration: 0.4 }}
            >
              <AppCard app={app} onOpen={() => setActive(app)} />
            </motion.div>
          ))}
      </motion.div>

      <AppDetail app={active} onClose={() => setActive(null)} />
    </div>
  )
}
