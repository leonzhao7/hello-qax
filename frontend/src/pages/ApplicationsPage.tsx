import { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { motion } from "framer-motion"
import { AlertCircle, ArrowUpRight, Boxes, ChevronLeft, ChevronRight, Eye, RefreshCw, ScanLine, ScrollText, Server } from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { Panel, PanelHeader, PanelBody } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Modal } from "@/components/ui/modal"
import { RiskRing } from "@/components/shared/RiskRing"
import { SeverityBadge } from "@/components/shared/SeverityBadge"
import { useToast } from "@/components/ui/toast"
import { componentById, vulnsOf, type Application } from "@/data/mock"
import { cn, riskColor } from "@/lib/utils"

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

const APPLICATION_PAGE_SIZE = 20

interface ProjectResponse {
  id: number
  external_id: string
  provider: string
  name: string
  creator?: string
  created_at: string
  updated_at: string
  repository?: string
  component_count?: number
  components?: { id: number }[]
  code_name?: string
  task_begin_time?: string
}

interface ProjectPageResponse {
  items?: ProjectResponse[]
  total?: number
  limit?: number
  offset?: number
}

interface SyncLogEntry {
  kind: "log" | "result" | "error"
  level?: "info" | "success" | "warn" | "error"
  project?: string
  message?: string
  count?: number
  timestamp?: string
}

function projectToApplication(project: ProjectResponse): Application {
  return {
    id: String(project.id || project.external_id),
    name: project.name,
    nameZh: project.name,
    team: project.provider || "第三方服务器",
    creator: project.creator || "--",
    createdAt: project.created_at,
    codeName: project.code_name || "--",
    taskBeginTime: project.task_begin_time || "",
    runtime: "--",
    env: "dev",
    health: "secure",
    riskScore: 0,
    componentCount: project.component_count ?? project.components?.length ?? 0,
    vulns: { critical: 0, high: 0, medium: 0, low: 0 },
    lastScanAt: project.updated_at,
    repo: project.repository || "",
    dependencies: [],
  }
}

function formatCreatedAt(value?: string) {
  if (!value) return "--"
  const normalized = value.replace(/^(\d{4})-(\d{2})(\d{2}) /, "$1-$2-$3 ")
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return value || "--"
  return date.toLocaleString("zh-CN", { hour12: false }).replaceAll("/", "-")
}

function paginationItems(current: number, total: number): Array<number | string> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const pages = Array.from(new Set([1, current - 1, current, current + 1, total].filter((value) => value >= 1 && value <= total))).sort((a, b) => a - b)
  const result: Array<number | string> = []
  pages.forEach((pageNumber, index) => {
    const previous = pages[index - 1]
    if (previous && pageNumber - previous > 1) result.push(`ellipsis-${previous}`)
    result.push(pageNumber)
  })
  return result
}

function AppRow({ app, onOpen }: { app: Application; onOpen: () => void }) {
  const health = HEALTH_META[app.health]

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      className="group grid w-full grid-cols-[minmax(180px,1.5fr)_minmax(140px,1fr)_90px_minmax(160px,1fr)_minmax(100px,0.7fr)_minmax(160px,1fr)_48px] items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-accent-soft/60"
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
          <p className="truncate font-mono text-xs font-semibold text-foreground">{app.name}</p>
        </div>
      </div>
      <span className="truncate font-mono text-xs text-muted" title={app.codeName}>
        {app.codeName || "--"}
      </span>
      <span className="tnum font-mono text-xs text-muted">{app.componentCount}</span>
      <time dateTime={app.taskBeginTime} className="tnum font-mono text-xs text-muted">
        {formatCreatedAt(app.taskBeginTime)}
      </time>
      <span className="truncate text-xs text-muted">{app.creator}</span>
      <time dateTime={app.createdAt} className="tnum font-mono text-xs text-muted">
        {formatCreatedAt(app.createdAt)}
      </time>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onOpen()
        }}
        className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:bg-accent-soft hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        aria-label="查看详情"
      >
        <Eye className="h-4 w-4" />
      </button>
    </motion.div>
  )
}

interface ComponentDependency {
  id: number
  project_id: number
  purl: string
  source: string
  path: string
  created_at: string
}

function AppDetail({ app, onClose }: { app: Application | null; onClose: () => void }) {
  const toast = useToast()
  const health = app ? HEALTH_META[app.health] : null
  const [dependencies, setDependencies] = useState<ComponentDependency[]>([])
  const [loadingDeps, setLoadingDeps] = useState(false)

  useEffect(() => {
    if (!app) {
      setDependencies([])
      return
    }

    const fetchDependencies = async () => {
      setLoadingDeps(true)
      try {
        const depsResponse = await fetch(`/api/projects/${app.id}/dependencies`)
        if (depsResponse.ok) {
          const deps = await depsResponse.json()
          setDependencies(Array.isArray(deps) ? deps : [])
        } else {
          setDependencies([])
        }
      } catch (error) {
        console.error("Failed to fetch dependencies:", error)
        setDependencies([])
      } finally {
        setLoadingDeps(false)
      }
    }

    fetchDependencies()
  }, [app])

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
                title="组件依赖列表 · Component Dependencies"
                icon={<Boxes className="h-3.5 w-3.5" />}
                className="mb-3 rounded-md border px-4"
              />
              {loadingDeps ? (
                <div className="py-8 text-center font-mono text-xs text-faint">正在加载依赖信息...</div>
              ) : dependencies.length === 0 ? (
                <div className="py-8 text-center font-mono text-xs text-faint">暂无依赖信息</div>
              ) : (
                <div className="space-y-2">
                  {dependencies.map((dep, index) => (
                    <div
                      key={`${dep.purl}-${index}`}
                      className="flex items-start gap-4 rounded-md border border-line bg-surface-2/40 px-4 py-3 transition-colors hover:border-line-strong"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface font-mono text-xs font-bold text-accent">
                        {dep.purl.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-xs font-semibold text-foreground">
                          {dep.purl}
                        </p>
                        {dep.source && (
                          <p className="mt-0.5 truncate text-[10px] text-muted">
                            引入方: {dep.source}
                          </p>
                        )}
                        {dep.path && (
                          <p className="mt-0.5 truncate font-mono text-[10px] text-faint" title={dep.path}>
                            {dep.path}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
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

function SyncLogWindow({ open, onClose, logs, syncing }: { open: boolean; onClose: () => void; logs: SyncLogEntry[]; syncing: boolean }) {
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [logs])

  return (
    <Modal open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()} className="max-w-3xl">
      <div className="flex max-h-[78vh] flex-col">
        <div className="flex items-center gap-3 border-b border-line bg-surface-2/60 px-6 py-5 pr-12">
          <ScrollText className="h-4 w-4 text-accent" />
          <div>
            <h2 className="font-mono text-sm font-bold text-foreground">应用同步日志</h2>
            <p className="mt-1 text-[11px] text-faint">{syncing ? "正在获取项目与组件数据..." : "同步任务已结束"}</p>
          </div>
          {syncing && <RefreshCw className="ml-auto h-3.5 w-3.5 animate-spin text-accent" />}
        </div>
        <div className="min-h-[220px] flex-1 overflow-y-auto bg-[#08090b] px-5 py-4 font-mono text-[11px] leading-relaxed">
          {logs.length === 0 ? (
            <p className="text-faint">等待同步日志...</p>
          ) : (
            logs.map((entry, index) => {
              const level = entry.level ?? "info"
              const levelColor = level === "error" ? "text-critical" : level === "warn" ? "text-medium" : level === "success" ? "text-safe" : "text-low"
              const time = entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString("zh-CN", { hour12: false }) : "--:--:--"
              return (
                <div key={`${entry.timestamp ?? "log"}-${index}`} className="grid grid-cols-[64px_minmax(100px,180px)_1fr] gap-3 border-b border-white/5 py-2 last:border-0">
                  <span className="text-faint">{time}</span>
                  <span className="truncate text-foreground" title={entry.project}>{entry.project || "系统"}</span>
                  <span className={levelColor}>{entry.message || ""}{entry.kind === "result" && typeof entry.count === "number" ? `（${entry.count} 条）` : ""}</span>
                </div>
              )
            })
          )}
          <div ref={endRef} />
        </div>
      </div>
    </Modal>
  )
}

export default function ApplicationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const [applications, setApplications] = useState<Application[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState("")
  const [active, setActive] = useState<Application | null>(null)
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([])
  const [logOpen, setLogOpen] = useState(false)
  const loadSequence = useRef(0)

  const loadApplications = useCallback(async (requestedPage: number) => {
    const requestID = ++loadSequence.current
    const response = await fetch(`/api/projects?view=summary&limit=${APPLICATION_PAGE_SIZE}&offset=${(requestedPage - 1) * APPLICATION_PAGE_SIZE}`)
    const body = (await response.json().catch(() => ({}))) as ProjectPageResponse & { error?: string }
    if (requestID !== loadSequence.current) return
    if (!response.ok) throw new Error(body.error || "无法读取应用列表")
    const items = Array.isArray(body.items) ? body.items : []
    setApplications(items.map(projectToApplication))
    setTotal(typeof body.total === "number" ? body.total : items.length)
  }, [])

  useEffect(() => {
    let mounted = true
    setLoading(true)
    loadApplications(page)
      .catch((reason: unknown) => {
        if (!mounted) return
        setError(reason instanceof Error ? reason.message : "无法读取应用列表")
        setApplications([])
      })
      .finally(() => mounted && setLoading(false))
    return () => {
      mounted = false
    }
  }, [loadApplications, page])

  const syncApplications = async () => {
    setSyncing(true)
    setError("")
    setSyncLogs([])
    setLogOpen(true)
    try {
      const response = await fetch("/api/sync/subjects/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      })
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error || "应用同步失败")
      }
      if (!response.body) throw new Error("同步日志流不可用")
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""
      let resultCount: number | undefined
      const consume = (line: string) => {
        if (!line.trim()) return
        const entry = JSON.parse(line) as SyncLogEntry
        setSyncLogs((current) => [...current, entry])
        if (entry.kind === "error") throw new Error(entry.message || "应用同步失败")
        if (entry.kind === "result") resultCount = entry.count ?? 0
      }
      try {
        while (true) {
          const chunk = await reader.read()
          buffer += decoder.decode(chunk.value, { stream: !chunk.done })
          const lines = buffer.split("\n")
          buffer = lines.pop() || ""
          for (const line of lines) consume(line)
          if (chunk.done) break
        }
        if (buffer.trim()) consume(buffer)
      } catch (reason) {
        await reader.cancel().catch(() => undefined)
        throw reason
      }
      setPage(1)
      await loadApplications(1)
      toast(`应用同步完成，共 ${resultCount ?? 0} 条记录`)
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "应用同步失败")
    } finally {
      setSyncing(false)
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / APPLICATION_PAGE_SIZE))
  const safePage = Math.min(page, pageCount)

  useEffect(() => {
    if (page > pageCount) setPage(pageCount)
  }, [page, pageCount])

  const focusId = searchParams.get("focus")
  useEffect(() => {
    if (focusId && !loading) {
      const a = applications.find((x) => x.id === focusId || x.name === focusId)
      if (a) setActive(a)
      setSearchParams({}, { replace: true })
    }
  }, [focusId, loading, applications, setSearchParams])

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
              {loading ? "读取中..." : `${total} 个应用`}
            </Badge>
            {syncLogs.length > 0 && (
              <Button type="button" variant="ghost" onClick={() => setLogOpen(true)}>
                <ScrollText className="h-3.5 w-3.5" />
                日志
              </Button>
            )}
            <Button type="button" variant="outline" onClick={syncApplications} disabled={loading || syncing}>
              <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
              {syncing ? "同步中" : "同步"}
            </Button>
          </>
        }
      />

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-md border border-critical/30 bg-critical/10 px-4 py-3 text-sm text-critical">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Panel>
          <PanelBody className="py-16 text-center font-mono text-xs text-faint">正在读取应用列表...</PanelBody>
        </Panel>
      ) : total === 0 ? (
        <Panel>
          <PanelBody className="py-16 text-center">
            <p className="font-mono text-sm text-foreground">暂无应用数据</p>
            <p className="mt-2 text-xs text-faint">点击右上角“同步”从第三方服务器获取项目。</p>
          </PanelBody>
        </Panel>
      ) : (
        <Panel className="overflow-x-auto">
          <div className="min-w-[1080px]">
            <div className="grid grid-cols-[minmax(180px,1.5fr)_minmax(140px,1fr)_90px_minmax(160px,1fr)_minmax(100px,0.7fr)_minmax(160px,1fr)_48px] gap-4 border-b border-line px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
              <span>项目</span>
              <span>代码</span>
              <span>组件数量</span>
              <span>最后任务时间</span>
              <span>创建者</span>
              <span>创建时间</span>
              <span>操作</span>
            </div>
            <div className="divide-y divide-line">
              {applications.map((app) => (
                <AppRow key={app.id} app={app} onOpen={() => setActive(app)} />
              ))}
            </div>
          </div>
        </Panel>
      )}

      {total > 0 && (
        <div className="mt-5 flex items-center justify-center gap-1.5">
          <Button variant="ghost" size="icon" disabled={safePage <= 1 || loading} onClick={() => setPage(safePage - 1)} aria-label="上一页">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {paginationItems(safePage, pageCount).map((item) => typeof item === "number" ? (
              <button
                type="button"
                key={item}
                onClick={() => setPage(item)}
                className={`tnum h-9 w-9 cursor-pointer rounded-md font-mono text-xs transition-colors ${item === safePage ? "bg-accent font-bold text-accent-ink" : "text-muted hover:bg-foreground/5 hover:text-foreground"}`}
              >
                {item}
              </button>
            ) : (
              <span key={item} className="flex h-9 w-7 items-center justify-center font-mono text-xs text-faint">...</span>
            ))}
          <Button variant="ghost" size="icon" disabled={safePage >= pageCount || loading} onClick={() => setPage(safePage + 1)} aria-label="下一页">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      <AppDetail app={active} onClose={() => setActive(null)} />
      <SyncLogWindow open={logOpen} onClose={() => setLogOpen(false)} logs={syncLogs} syncing={syncing} />
    </div>
  )
}
