import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { ChevronLeft, ChevronRight, Package, RefreshCw, SearchX } from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { Panel, PanelBody } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Modal } from "@/components/ui/modal"
import { SearchInput } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { EmptyState } from "@/components/shared/EmptyState"
import { useToast } from "@/components/ui/toast"

const PAGE_SIZE = 15

interface ComponentRecord {
  id: number
  external_id: string
  provider: string
  name: string
  group?: string
  ecosystem: string
  version: string
  latest_version?: string
  project_count?: number
  vulnerability_count?: number
  description?: string
  license?: string
  updated_at?: string
}

interface ComponentPageResponse {
  items?: ComponentRecord[]
  total?: number
  error?: string
}

const API_PAGE_SIZE = 200

async function fetchAllLinkedComponents() {
  const items: ComponentRecord[] = []
  let offset = 0
  while (true) {
    const response = await fetch(`/api/components?view=summary&project_linked=true&limit=${API_PAGE_SIZE}&offset=${offset}`)
    const body = (await response.json().catch(() => ({}))) as ComponentPageResponse
    if (!response.ok) throw new Error(body.error || "无法读取组件资产")
    const pageItems = Array.isArray(body.items) ? body.items : []
    items.push(...pageItems)
    const total = typeof body.total === "number" ? body.total : items.length
    if (pageItems.length === 0 || items.length >= total) return items
    offset += pageItems.length
  }
}

function formatTimestamp(value?: string) {
  if (!value) return "--"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString("zh-CN", { hour12: false }).replaceAll("/", "-")
}

function ComponentDetail({ component, onClose }: { component: ComponentRecord | null; onClose: () => void }) {
  return (
    <Modal open={!!component} onOpenChange={(open) => !open && onClose()} className="max-w-2xl">
      {component && (
        <div className="max-h-[88vh] overflow-y-auto">
          <div className="border-b border-line bg-surface-2/60 px-7 py-6">
            <div className="flex items-start gap-4 pr-10">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-line bg-surface font-mono text-sm font-bold text-accent">
                {component.name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-mono text-xl font-bold text-foreground">{component.name}</h2>
                <p className="mt-1 truncate font-mono text-xs text-faint">{component.group || component.external_id}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="neutral">{component.ecosystem}</Badge>
                  <Badge variant={component.version === component.latest_version ? "safe" : "medium"}>
                    v{component.version}
                  </Badge>
                  {component.license && <Badge variant="neutral">{component.license}</Badge>}
                </div>
              </div>
            </div>
          </div>
          <PanelBody className="px-7 py-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["关联项目", component.project_count ?? 0],
                ["漏洞数量", component.vulnerability_count ?? 0],
                ["最新版本", component.latest_version || "--"],
                ["同步时间", formatTimestamp(component.updated_at)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-md border border-line bg-surface-2/50 p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">{label}</p>
                  <p className="mt-1.5 truncate font-mono text-sm font-semibold text-foreground" title={String(value)}>
                    {value}
                  </p>
                </div>
              ))}
            </div>
            {component.description && (
              <div className="mt-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">组件描述</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">{component.description}</p>
              </div>
            )}
            <div className="mt-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">组件标识</p>
              <p className="mt-2 break-all font-mono text-xs text-muted">{component.external_id}</p>
            </div>
          </PanelBody>
        </div>
      )}
    </Modal>
  )
}

function ComponentRow({ component, onOpen }: { component: ComponentRecord; onOpen: () => void }) {
  const versionVariant = component.latest_version
    ? component.version === component.latest_version ? "safe" : "medium"
    : "neutral"
  return (
    <button
      type="button"
      onClick={onOpen}
      className="grid w-full cursor-pointer grid-cols-[minmax(260px,1.8fr)_minmax(90px,0.65fr)_minmax(120px,0.9fr)_90px_90px_minmax(150px,1fr)_36px] items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-accent-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
    >
      <div className="min-w-0">
        <p className="truncate font-mono text-xs font-semibold text-foreground">{component.name || "未命名组件"}</p>
        <p className="truncate font-mono text-[10px] text-faint" title={component.group || component.external_id}>
          {component.group || component.external_id || "--"}
        </p>
      </div>
      <span className="truncate font-mono text-[11px] uppercase text-muted">{component.ecosystem || "--"}</span>
      <Badge variant={versionVariant}>v{component.version || "--"}</Badge>
      <span className="tnum font-mono text-xs text-muted">{component.project_count ?? 0}</span>
      <span className="tnum font-mono text-xs text-muted">{component.vulnerability_count ?? 0}</span>
      <time dateTime={component.updated_at} className="truncate tnum font-mono text-xs text-muted">
        {formatTimestamp(component.updated_at)}
      </time>
      <ChevronRight className="h-4 w-4 text-faint" />
    </button>
  )
}

export default function ComponentsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [components, setComponents] = useState<ComponentRecord[]>([])
  const [query, setQuery] = useState("")
  const [ecosystem, setEcosystem] = useState("all")
  const [sort, setSort] = useState("updated")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")
  const [active, setActive] = useState<ComponentRecord | null>(null)
  const toast = useToast()

  const loadComponents = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true)
    else setLoading(true)
    setError("")
    try {
      setComponents(await fetchAllLinkedComponents())
      if (showRefresh) toast("组件资产已刷新", "info")
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "无法读取组件资产")
      setComponents([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [toast])

  useEffect(() => {
    void loadComponents()
  }, [loadComponents])

  useEffect(() => {
    const focusId = searchParams.get("focus")
    if (!focusId || loading) return
    const match = components.find((component) => String(component.id) === focusId || component.external_id === focusId || component.name === focusId)
    if (match) setActive(match)
    setSearchParams({}, { replace: true })
  }, [components, loading, searchParams, setSearchParams])

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return [...components]
      .filter((component) => {
        const matchesEcosystem = ecosystem === "all" || component.ecosystem.toLowerCase() === ecosystem
        const haystack = `${component.name} ${component.group || ""} ${component.external_id}`.toLowerCase()
        return matchesEcosystem && (!normalized || haystack.includes(normalized))
      })
      .sort((a, b) => {
        if (sort === "name") return a.name.localeCompare(b.name)
        if (sort === "projects") return (b.project_count ?? 0) - (a.project_count ?? 0)
        if (sort === "vulns") return (b.vulnerability_count ?? 0) - (a.vulnerability_count ?? 0)
        return (b.updated_at || "").localeCompare(a.updated_at || "")
      })
  }, [components, ecosystem, query, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  return (
    <div>
      <PageHeader
        kicker="Component Registry"
        title="组件资产库"
        description="展示应用同步得到的真实组件资产：版本、关联项目、漏洞数量与同步时间。"
        index="02"
        actions={
          <>
            <Badge variant="accent" className="h-9 rounded-md px-4 text-xs">
              {loading ? "读取中..." : `${components.length} 个组件`}
            </Badge>
            <Button type="button" variant="outline" onClick={() => void loadComponents(true)} disabled={loading || refreshing}>
              <RefreshCw className={refreshing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
              刷新
            </Button>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setPage(1)
          }}
          placeholder="搜索组件名、GroupId 或标识..."
          className="w-[300px]"
        />
        <Select
          value={ecosystem}
          onValueChange={(value) => {
            setEcosystem(value)
            setPage(1)
          }}
          options={[{ value: "all", label: "全部生态" }, { value: "java", label: "Java" }, { value: "javascript", label: "JavaScript" }]}
        />
        <Select
          value={sort}
          onValueChange={setSort}
          options={[{ value: "updated", label: "按同步时间" }, { value: "name", label: "按名称" }, { value: "projects", label: "按关联项目" }, { value: "vulns", label: "按漏洞数量" }]}
        />
        <span className="ml-auto font-mono text-[11px] text-faint">{filtered.length} 条结果</span>
      </div>

      {error ? (
        <Panel>
          <PanelBody className="py-16 text-center text-sm text-critical">{error}</PanelBody>
        </Panel>
      ) : loading ? (
        <Panel>
          <PanelBody className="py-16 text-center font-mono text-xs text-faint">正在读取组件资产...</PanelBody>
        </Panel>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={components.length === 0 ? Package : SearchX}
          title={components.length === 0 ? "暂无同步组件" : "未匹配到组件"}
          hint={components.length === 0 ? "请先在应用管理页面执行同步，再返回查看组件资产。" : "尝试更换关键词或筛选条件。"}
          actionLabel={components.length === 0 ? "刷新组件" : "重置筛选"}
          onAction={() => {
            if (components.length === 0) void loadComponents(true)
            else {
              setQuery("")
              setEcosystem("all")
              setPage(1)
            }
          }}
        />
      ) : (
        <Panel className="overflow-x-auto">
          <div className="min-w-[1000px]">
            <div className="grid grid-cols-[minmax(260px,1.8fr)_minmax(90px,0.65fr)_minmax(120px,0.9fr)_90px_90px_minmax(150px,1fr)_36px] gap-4 border-b border-line px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
              <span>组件 / GroupId</span>
              <span>生态</span>
              <span>版本</span>
              <span>关联项目</span>
              <span>漏洞</span>
              <span>最后同步</span>
              <span />
            </div>
            <div className="divide-y divide-line">
              {pageItems.map((component) => (
                <ComponentRow key={component.id} component={component} onOpen={() => setActive(component)} />
              ))}
            </div>
          </div>
        </Panel>
      )}

      {filtered.length > 0 && (
        <div className="mt-5 flex items-center justify-center gap-1.5">
          <Button variant="ghost" size="icon" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
            <button
              type="button"
              key={pageNumber}
              onClick={() => setPage(pageNumber)}
              className={`tnum h-9 w-9 cursor-pointer rounded-md font-mono text-xs transition-colors ${pageNumber === safePage ? "bg-accent font-bold text-accent-ink" : "text-muted hover:bg-foreground/5 hover:text-foreground"}`}
            >
              {pageNumber}
            </button>
          ))}
          <Button variant="ghost" size="icon" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      <ComponentDetail component={active} onClose={() => setActive(null)} />
    </div>
  )
}
