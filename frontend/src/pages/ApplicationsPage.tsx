import { useCallback, useEffect, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { motion } from "framer-motion"
import { AlertCircle, Eye, RefreshCw, ScrollText, Trash2 } from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { Pagination } from "@/components/shared/Pagination"
import { Panel, PanelBody } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { Modal } from "@/components/ui/modal"
import { SearchInput } from "@/components/ui/input"
import { useToast } from "@/components/ui/toast"
import { type Application } from "@/data/mock"
import { cn } from "@/lib/utils"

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

function AppRow({ app, onOpen, onDelete }: { app: Application; onOpen: () => void; onDelete: () => void }) {
  const health = HEALTH_META[app.health]

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      className="group grid w-full grid-cols-[minmax(180px,1.5fr)_minmax(140px,1fr)_90px_minmax(160px,1fr)_minmax(100px,0.7fr)_minmax(160px,1fr)_84px] items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-accent-soft/60"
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
      <div className="flex items-center gap-1.5">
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
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:border-critical/50 hover:bg-critical/10 hover:text-critical focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-critical"
          aria-label="删除项目"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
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
  const navigate = useNavigate()
  const toast = useToast()
  const [applications, setApplications] = useState<Application[]>([])
  const [total, setTotal] = useState(0)
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState("")
  const [deleting, setDeleting] = useState<Application | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([])
  const [logOpen, setLogOpen] = useState(false)
  const loadSequence = useRef(0)

  const loadApplications = useCallback(async (requestedPage: number) => {
    const requestID = ++loadSequence.current
    const search = query.trim()
    const queryParam = search ? `&q=${encodeURIComponent(search)}` : ""
    const response = await fetch(`/api/projects?view=summary&limit=${APPLICATION_PAGE_SIZE}&offset=${(requestedPage - 1) * APPLICATION_PAGE_SIZE}${queryParam}`)
    const body = (await response.json().catch(() => ({}))) as ProjectPageResponse & { error?: string }
    if (requestID !== loadSequence.current) return
    if (!response.ok) throw new Error(body.error || "无法读取应用列表")
    const items = Array.isArray(body.items) ? body.items : []
    setApplications(items.map(projectToApplication))
    setTotal(typeof body.total === "number" ? body.total : items.length)
  }, [query])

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

  const deleteApplication = async () => {
    if (!deleting) return
    setDeletingId(deleting.id)
    setError("")
    try {
      const response = await fetch(`/api/projects/${deleting.id}`, { method: "DELETE" })
      const body = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(body.error || "删除项目失败")
      setDeleting(null)
      const nextPage = applications.length === 1 && page > 1 ? page - 1 : page
      setPage(nextPage)
      await loadApplications(nextPage)
      toast("项目及其依赖关系已删除", "info")
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "删除项目失败")
    } finally {
      setDeletingId(null)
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
      setSearchParams({}, { replace: true })
      if (a) navigate(`/applications/${a.id}`)
    }
  }, [focusId, loading, applications, setSearchParams, navigate])

  return (
    <div>
      <PageHeader
        title="项目列表"
      />

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-md border border-critical/30 bg-critical/10 px-4 py-3 text-sm text-critical">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setPage(1)
          }}
          placeholder="搜索应用名称、标识或描述..."
          className="w-[320px]"
          aria-label="搜索应用"
        />
        <Button type="button" variant="outline" onClick={syncApplications} disabled={loading || syncing}>
          <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
          {syncing ? "同步中" : "同步"}
        </Button>
        {syncLogs.length > 0 && (
          <Button type="button" variant="ghost" onClick={() => setLogOpen(true)}>
            <ScrollText className="h-3.5 w-3.5" />
            日志
          </Button>
        )}
      </div>

      {loading ? (
        <Panel>
          <PanelBody className="py-16 text-center font-mono text-xs text-faint">正在读取应用列表...</PanelBody>
        </Panel>
      ) : total === 0 ? (
        <Panel>
          <PanelBody className="py-16 text-center">
            <p className="font-mono text-sm text-foreground">{query.trim() ? "未匹配到应用" : "暂无应用数据"}</p>
            <p className="mt-2 text-xs text-faint">{query.trim() ? "尝试更换搜索关键词。" : "点击右上角“同步”从第三方服务器获取项目。"}</p>
          </PanelBody>
        </Panel>
      ) : (
        <Panel className="overflow-x-auto">
          <div className="min-w-[1080px]">
            <div className="grid grid-cols-[minmax(180px,1.5fr)_minmax(140px,1fr)_90px_minmax(160px,1fr)_minmax(100px,0.7fr)_minmax(160px,1fr)_84px] gap-4 border-b border-line px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
              <span>项目</span>
              <span>代码</span>
              <span>组件数量</span>
              <span>最后任务时间</span>
              <span>创建者</span>
              <span>创建时间</span>
              <span />
            </div>
            <div className="divide-y divide-line">
              {applications.map((app) => (
                <AppRow key={app.id} app={app} onOpen={() => navigate(`/applications/${app.id}`)} onDelete={() => setDeleting(app)} />
              ))}
            </div>
          </div>
        </Panel>
      )}

      {total > 0 && <Pagination page={safePage} pageCount={pageCount} total={total} onPageChange={setPage} disabled={loading} />}

      <SyncLogWindow open={logOpen} onClose={() => setLogOpen(false)} logs={syncLogs} syncing={syncing} />

      <Modal open={!!deleting} onOpenChange={(open) => !open && !deletingId && setDeleting(null)} className="max-w-md">
        <div className="px-6 py-6 pr-12">
          <h2 className="font-mono text-sm font-bold text-foreground">删除项目</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            确定删除项目「{deleting?.name}」吗？项目任务、组件关联和依赖明细都会被删除，共享组件资产不会删除。
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setDeleting(null)} disabled={!!deletingId}>取消</Button>
            <Button type="button" variant="danger" onClick={() => void deleteApplication()} disabled={!!deletingId}>
              <Trash2 className="h-3.5 w-3.5" />
              {deletingId ? "删除中" : "确认删除"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
