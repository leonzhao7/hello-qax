import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowLeft, Boxes } from "lucide-react"
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel"

interface ComponentDependency {
  id: number
  project_id: number
  purl: string
  source: string
  path: string
  created_at: string
}

interface ProjectDetail {
  id: number
  name: string
  component_count?: number
}

function parsePurl(purl: string): { name: string; version: string } {
  if (!purl) return { name: "--", version: "--" }
  const withoutQualifiers = purl.split("?")[0]
  const at = withoutQualifiers.lastIndexOf("@")
  if (at <= 0) return { name: withoutQualifiers.replace(/^pkg:/, ""), version: "--" }
  return {
    name: withoutQualifiers.slice(0, at).replace(/^pkg:/, ""),
    version: withoutQualifiers.slice(at + 1) || "--",
  }
}

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [project, setProject] = useState<ProjectDetail | null>(null)
  const [dependencies, setDependencies] = useState<ComponentDependency[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!id) return
    let mounted = true
    setLoading(true)
    setError("")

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
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">Application Detail</p>
          <h1 className="truncate font-mono text-xl font-bold text-foreground">
            {loading ? "读取中..." : project?.name || `#${id}`}
          </h1>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-critical/30 bg-critical/10 px-4 py-3 text-sm text-critical">{error}</div>
      )}

      <Panel>
        <PanelHeader title="组件依赖列表 · Component Dependencies" icon={<Boxes className="h-3.5 w-3.5" />} />
        <PanelBody className="p-0">
          {loading ? (
            <div className="py-16 text-center font-mono text-xs text-faint">正在加载依赖信息...</div>
          ) : dependencies.length === 0 ? (
            <div className="py-16 text-center font-mono text-xs text-faint">暂无依赖信息</div>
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
                  {dependencies.map((dep, index) => {
                    const parsed = parsePurl(dep.purl)
                    return (
                      <motion.div
                        key={`${dep.purl}-${index}`}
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
    </div>
  )
}
