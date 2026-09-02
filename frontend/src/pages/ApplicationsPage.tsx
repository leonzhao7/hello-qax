import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowUpRight, Boxes, ChevronRight, ScanLine, Server } from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { Panel, PanelHeader, PanelBody } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Modal } from "@/components/ui/modal"
import { RiskRing } from "@/components/shared/RiskRing"
import { SeverityBadge } from "@/components/shared/SeverityBadge"
import { useToast } from "@/components/ui/toast"
import { APPLICATIONS, componentById, vulnsOf, type Application } from "@/data/mock"
import { cn, formatDate, riskColor } from "@/lib/utils"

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

function AppRow({ app, onOpen }: { app: Application; onOpen: () => void }) {
  const health = HEALTH_META[app.health]

  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      type="button"
      onClick={onOpen}
      className="group grid w-full cursor-pointer grid-cols-[minmax(0,1.7fr)_minmax(120px,0.8fr)_minmax(140px,0.9fr)_36px] items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-accent-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span
            className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full opacity-60"
            style={{ background: health.color }}
          />
          <span
            className="relative inline-flex h-2.5 w-2.5 rounded-full"
            style={{ background: health.color }}
          />
        </span>
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <p className="truncate font-mono text-xs font-semibold text-foreground">{app.name}</p>
            <Badge variant={ENV_META[app.env].variant} dot>
              {ENV_META[app.env].label}
            </Badge>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-faint">
            {app.nameZh} · {app.team}
          </p>
        </div>
      </div>
      <span className="truncate text-xs text-muted">{app.creator}</span>
      <time dateTime={app.createdAt} className="tnum font-mono text-xs text-muted">
        {formatDate(app.createdAt)}
      </time>
      <ChevronRight className="h-4 w-4 text-faint transition-transform group-hover:translate-x-0.5" />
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

      <Panel className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(120px,0.8fr)_minmax(140px,0.9fr)_36px] gap-4 border-b border-line px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
            <span>项目名称</span>
            <span>创建者</span>
            <span>创建时间</span>
            <span />
          </div>
          <div className="divide-y divide-line">
            {[...APPLICATIONS]
              .sort((a, b) => b.riskScore - a.riskScore)
              .map((app) => (
                <AppRow key={app.id} app={app} onOpen={() => setActive(app)} />
              ))}
          </div>
        </div>
      </Panel>

      <AppDetail app={active} onClose={() => setActive(null)} />
    </div>
  )
}
