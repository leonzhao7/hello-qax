import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react"
import { Panel, PanelBody } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { SearchInput } from "@/components/ui/input"
import { parsePurl } from "@/lib/purl"

const PAGE_SIZE = 15

interface ComponentDependency {
  id: number
  project_id: number
  purl?: string
  name?: string
  source: string
  path: string
  created_at: string
}

interface ProjectDetail {
  id: number
  name: string
  component_count?: number
}

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [project, setProject] = useState<ProjectDetail | null>(null)
  const [dependencies, setDependencies] = useState<ComponentDependency[]>([])
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const filteredDependencies = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return dependencies
    return dependencies.filter((dependency) => {
      const parsed = parsePurl(dependency.purl || dependency.name)
      return parsed.name.toLowerCase().includes(normalized)
    })
  }, [dependencies, query])

  const pageCount = Math.max(1, Math.ceil(filteredDependencies.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const pageItems = filteredDependencies.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  useEffect(() => {
    if (!id) return
    let mounted = true
    setLoading(true)
    setError("")
    setQuery("")
    setPage(1)

    Promise.all([
      fetch(`/api/projects/${id}`).then((response) => (response.ok ? response.json() : null)),
      fetch(`/api/projects/${id}/dependencies`).then((response) => (response.ok ? response.json() : [])),
    ])
      .then(([projectBody, depsBody]) => {
        if (!mounted) return
        setProject(projectBody as ProjectDetail | null)
        setDependencies(Array.isArray(depsBody) ? depsBody : [])
      })
      .catch(() => mounted && setError("无法读取应用详情"))
      .finally(() => mounted && setLoading(false))

    return () => {
      mounted = false
    }
  }, [id])

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/applications")}
          className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:bg-accent-soft hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="返回应用列表"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate font-mono text-xl font-bold text-foreground">
            {loading ? "读取中..." : project?.name || `#${id}`}
          </h1>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-critical/30 bg-critical/10 px-4 py-3 text-sm text-critical">{error}</div>
      )}

      {!loading && dependencies.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(1)
            }}
            placeholder="搜索组件名称..."
            className="w-[280px]"
            aria-label="搜索组件名称"
          />
          <span className="ml-auto font-mono text-[11px] text-faint">
            {filteredDependencies.length} 条结果
          </span>
        </div>
      )}

      <Panel>
        <PanelBody className="p-0">
          {loading ? (
            <div className="py-16 text-center font-mono text-xs text-faint">正在加载依赖信息...</div>
          ) : dependencies.length === 0 ? (
            <div className="py-16 text-center font-mono text-xs text-faint">暂无依赖信息</div>
          ) : filteredDependencies.length === 0 ? (
            <div className="py-16 text-center font-mono text-xs text-faint">未匹配到组件</div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[900px]">
                <div className="grid grid-cols-[minmax(220px,2fr)_minmax(120px,0.8fr)_minmax(140px,1fr)_minmax(260px,2fr)] gap-4 border-b border-line px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
                  <span>组件名称</span>
                  <span>版本</span>
                  <span>依赖源</span>
                  <span>依赖路径</span>
                </div>
                <div className="divide-y divide-line">
                  {pageItems.map((dep, index) => {
                    const componentPurl = dep.purl || dep.name
                    const parsed = parsePurl(componentPurl)
                    return (
                      <motion.div
                        key={`${componentPurl || "component"}-${index}`}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.24, delay: Math.min(index, 12) * 0.015 }}
                        className="grid grid-cols-[minmax(220px,2fr)_minmax(120px,0.8fr)_minmax(140px,1fr)_minmax(260px,2fr)] items-center gap-4 px-5 py-3 transition-colors hover:bg-accent-soft/60"
                      >
                        <span className="truncate font-mono text-xs font-semibold text-foreground" title={parsed.name}>
                          {parsed.name}
                        </span>
                        <span className="truncate font-mono text-xs text-muted" title={parsed.version}>
                          {parsed.version}
                        </span>
                        <span className="truncate text-xs text-muted" title={dep.source}>
                          {dep.source || "--"}
                        </span>
                        <span className="truncate font-mono text-[11px] text-faint" title={dep.path}>
                          {dep.path || "--"}
                        </span>
                      </motion.div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </PanelBody>
      </Panel>

      {filteredDependencies.length > 0 && pageCount > 1 && (
        <div className="mt-5 flex items-center justify-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            disabled={safePage <= 1}
            onClick={() => setPage(safePage - 1)}
            aria-label="上一页"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
            <button
              type="button"
              key={pageNumber}
              onClick={() => setPage(pageNumber)}
              className={`tnum h-9 w-9 cursor-pointer rounded-md font-mono text-xs transition-colors ${pageNumber === safePage ? "bg-accent font-bold text-accent-ink" : "text-muted hover:bg-foreground/5 hover:text-foreground"}`}
              aria-label={`第 ${pageNumber} 页`}
              aria-current={pageNumber === safePage ? "page" : undefined}
            >
              {pageNumber}
            </button>
          ))}
          <Button
            variant="ghost"
            size="icon"
            disabled={safePage >= pageCount}
            onClick={() => setPage(safePage + 1)}
            aria-label="下一页"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
