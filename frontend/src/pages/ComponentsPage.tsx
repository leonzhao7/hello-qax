import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { motion } from "framer-motion"
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  LayoutGrid,
  List,
  Package,
  RefreshCw,
  SearchX,
} from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { Panel } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Modal } from "@/components/ui/modal"
import { SearchInput } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { FilterChip } from "@/components/ui/segmented"
import { SeverityBadge } from "@/components/shared/SeverityBadge"
import { EmptyState } from "@/components/shared/EmptyState"
import { RiskRing } from "@/components/shared/RiskRing"
import { useToast } from "@/components/ui/toast"
import {
  CATEGORIES,
  COMPONENTS,
  vulnsOf,
  componentById,
  type JavaComponent,
} from "@/data/mock"
import {
  SEVERITY_META,
  cn,
  formatCompact,
  formatDate,
  riskColor,
  timeAgo,
  totalVulns,
  type Severity,
} from "@/lib/utils"

const PAGE_SIZE = 8

/* ------------------------------ detail modal ----------------------------- */

function ComponentDetail({
  component,
  onClose,
}: {
  component: JavaComponent | null
  onClose: () => void
}) {
  const toast = useToast()
  const [tab, setTab] = useState<"overview" | "vulns" | "versions">("overview")
  useEffect(() => setTab("overview"), [component])

  const vulns = component ? vulnsOf(component.id) : []

  return (
    <Modal open={!!component} onOpenChange={(o) => !o && onClose()} className="max-w-3xl">
      {component && (
        <div className="max-h-[88vh] overflow-y-auto">
          {/* header */}
          <div className="border-b border-line bg-surface-2/60 px-7 py-6">
            <div className="flex items-start justify-between gap-6 pr-10">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-mono text-xl font-bold text-foreground">{component.name}</h2>
                  <Badge variant="neutral">{component.category}</Badge>
                  <Badge variant={component.vulns.critical > 0 ? "critical" : component.vulns.high > 0 ? "high" : "safe"} dot>
                    {component.vulns.critical + component.vulns.high > 0
                      ? `${component.vulns.critical + component.vulns.high} 个高危以上`
                      : "无高危漏洞"}
                  </Badge>
                </div>
                <p className="mt-1.5 font-mono text-xs text-faint">{component.groupId}</p>
                <p className="mt-3 max-w-lg text-xs leading-relaxed text-muted">
                  {component.description}
                </p>
              </div>
              <RiskRing
                value={component.riskScore}
                color={riskColor(component.riskScore)}
                size={84}
                label="Risk"
              />
            </div>
          </div>

          {/* tabs */}
          <div className="flex items-center gap-6 border-b border-line px-7">
            {(
              [
                ["overview", "组件概览"],
                ["vulns", `关联漏洞 ${vulns.length}`],
                ["versions", "版本轨迹"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cn(
                  "relative cursor-pointer py-3.5 font-mono text-xs tracking-[0.08em] transition-colors",
                  tab === key ? "text-foreground" : "text-faint hover:text-muted",
                )}
              >
                {label}
                {tab === key && (
                  <motion.span
                    layoutId="comp-detail-tab"
                    className="absolute inset-x-0 -bottom-px h-0.5 bg-accent"
                  />
                )}
              </button>
            ))}
          </div>

          {/* body */}
          <div className="px-7 py-6">
            {tab === "overview" && (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { icon: Package, label: "当前版本", value: component.version, sub: `最新 ${component.latestVersion}` },
                  { icon: RefreshCw, label: "版本状态", value: component.version === component.latestVersion ? "已同步" : "可升级", sub: "相对上游" },
                  { icon: Download, label: "周下载量", value: formatCompact(component.downloads), sub: "全网估算" },
                  { icon: ExternalLink, label: "许可证", value: component.license, sub: "OSI 认证" },
                ].map((m) => (
                  <div key={m.label} className="rounded-md border border-line bg-surface-2/50 p-4">
                    <m.icon className="h-4 w-4 text-accent" />
                    <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
                      {m.label}
                    </p>
                    <p className="mt-1 truncate font-mono text-sm font-semibold text-foreground">
                      {m.value}
                    </p>
                    <p className="mt-0.5 text-[11px] text-faint">{m.sub}</p>
                  </div>
                ))}
                <div className="col-span-2 rounded-md border border-line bg-surface-2/50 p-4 sm:col-span-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
                    引用该组件的应用
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {component.references.map((r) => (
                      <Badge key={r} variant="accent">{r}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "vulns" && (
              <div className="space-y-2">
                {vulns.length === 0 && (
                  <p className="py-10 text-center font-mono text-xs text-faint">
                    该组件当前版本无已确认漏洞
                  </p>
                )}
                {vulns.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center gap-4 rounded-md border border-line bg-surface-2/50 px-4 py-3 transition-colors hover:border-line-strong"
                  >
                    <span className="w-32 shrink-0 font-mono text-xs font-semibold text-foreground">
                      {v.id}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs text-muted">{v.title}</span>
                    <SeverityBadge severity={v.severity} />
                    <span className="tnum w-10 shrink-0 text-right font-mono text-xs font-bold" style={{ color: SEVERITY_META[v.severity].color }}>
                      {v.cvss.toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {tab === "versions" && (
              <div className="relative space-y-0 pl-5">
                <span className="absolute bottom-2 left-[5px] top-2 w-px bg-line" aria-hidden />
                {[
                  { v: component.version, date: "2026-08-12", note: "当前锁定版本", current: true },
                  { v: "6.1.8", date: "2026-05-02", note: "历史基线", current: false },
                  { v: "6.1.2", date: "2026-01-18", note: "初始引入", current: false },
                  { v: component.latestVersion, date: "2026-08-26", note: "上游最新版", current: false, latest: true },
                ].map((row) => (
                  <div key={row.v} className="relative flex items-center gap-4 py-3">
                    <span
                      className={cn(
                        "absolute -left-5 h-2.5 w-2.5 rounded-full border-2",
                        row.current
                          ? "border-accent bg-accent"
                          : row.latest
                            ? "border-safe bg-transparent"
                            : "border-line-strong bg-surface",
                      )}
                    />
                    <span className="w-24 font-mono text-xs font-semibold text-foreground">{row.v}</span>
                    <span className="tnum w-24 font-mono text-[11px] text-faint">{row.date}</span>
                    <span className="flex-1 text-xs text-muted">{row.note}</span>
                    {row.current && <Badge variant="accent">当前</Badge>}
                    {row.latest && <Badge variant="safe">上游</Badge>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* footer */}
          <div className="flex items-center justify-between gap-3 border-t border-line bg-surface-2/60 px-7 py-4">
            <span className="flex items-center gap-2 font-mono text-[11px] text-faint">
              <CalendarDays className="h-3.5 w-3.5" />
              元数据同步于 {formatDate(component.updatedAt)}
            </span>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => toast("已打开上游仓库页面", "info")}>
                上游仓库
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
              <Button
                onClick={() =>
                  toast(`已创建升级工单：${component.name} → ${component.latestVersion}`)
                }
              >
                创建升级工单
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

/* ------------------------------ card / row ------------------------------ */

function SeverityDots({ vulns }: { vulns: JavaComponent["vulns"] }) {
  const entries: [Severity, number][] = [
    ["critical", vulns.critical],
    ["high", vulns.high],
    ["medium", vulns.medium],
    ["low", vulns.low],
  ]
  return (
    <div className="flex items-center gap-2.5">
      {entries.map(([sev, count]) => (
        <span key={sev} className="flex items-center gap-1" title={`${SEVERITY_META[sev].label} ${count}`}>
          <span
            className={cn("h-1.5 w-1.5 rounded-full", count === 0 && "opacity-25")}
            style={{ background: SEVERITY_META[sev].color }}
          />
          <span className={cn("tnum font-mono text-[10px]", count === 0 ? "text-faint" : "text-muted")}>
            {count}
          </span>
        </span>
      ))}
    </div>
  )
}

function ComponentCard({ component, onOpen }: { component: JavaComponent; onOpen: () => void }) {
  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.3 }}
      onClick={onOpen}
      className="group flex cursor-pointer flex-col rounded-lg border border-line bg-surface p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-accent-line hover:shadow-[0_10px_36px_rgba(0,0,0,0.28)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md border border-line bg-surface-2 font-mono text-sm font-bold text-accent">
          {component.name.charAt(0).toUpperCase()}
        </div>
        <RiskRing value={component.riskScore} color={riskColor(component.riskScore)} size={54} thickness={4} />
      </div>
      <h3 className="mt-4 truncate font-mono text-sm font-semibold text-foreground">
        {component.name}
      </h3>
      <p className="mt-0.5 truncate font-mono text-[11px] text-faint">{component.groupId}</p>
      <p className="mt-3 line-clamp-2 min-h-[32px] text-[11px] leading-relaxed text-muted">
        {component.description}
      </p>
      <div className="mt-4 flex items-center gap-2">
        <Badge variant={component.version === component.latestVersion ? "safe" : "medium"}>
          v{component.version}
        </Badge>
        <Badge variant="neutral">{component.license}</Badge>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3.5">
        <SeverityDots vulns={component.vulns} />
        <span className="font-mono text-[10px] text-faint">{timeAgo(component.updatedAt)}</span>
      </div>
    </motion.button>
  )
}

function ComponentRow({ component, onOpen }: { component: JavaComponent; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="grid w-full cursor-pointer grid-cols-[1.6fr_0.7fr_0.7fr_1fr_0.5fr_36px] items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-accent-soft/60"
    >
      <div className="min-w-0">
        <p className="truncate font-mono text-xs font-semibold text-foreground">{component.name}</p>
        <p className="truncate font-mono text-[10px] text-faint">{component.groupId}</p>
      </div>
      <span className="truncate font-mono text-[11px] text-muted">{component.category}</span>
      <Badge variant={component.version === component.latestVersion ? "safe" : "medium"}>
        v{component.version}
      </Badge>
      <SeverityDots vulns={component.vulns} />
      <span
        className="tnum font-mono text-sm font-bold"
        style={{ color: riskColor(component.riskScore) }}
      >
        {component.riskScore}
      </span>
      <ChevronRight className="h-4 w-4 text-faint" />
    </button>
  )
}

/* -------------------------------- page ---------------------------------- */

export default function ComponentsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("全部")
  const [sort, setSort] = useState("risk")
  const [view, setView] = useState<"grid" | "list">("grid")
  const [page, setPage] = useState(1)
  const [active, setActive] = useState<JavaComponent | null>(null)

  const focusId = searchParams.get("focus")
  useEffect(() => {
    if (focusId) {
      const c = componentById(focusId)
      if (c) setActive(c)
      setSearchParams({}, { replace: true })
    }
  }, [focusId, setSearchParams])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = COMPONENTS.filter(
      (c) =>
        (category === "全部" || c.category === category) &&
        (q === "" || c.name.toLowerCase().includes(q) || c.groupId.toLowerCase().includes(q)),
    )
    list = [...list].sort((a, b) => {
      switch (sort) {
        case "vulns":
          return totalVulns(b.vulns) - totalVulns(a.vulns)
        case "updated":
          return b.updatedAt.localeCompare(a.updatedAt)
        case "name":
          return a.name.localeCompare(b.name)
        default:
          return b.riskScore - a.riskScore
      }
    })
    return list
  }, [query, category, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const openDetail = (c: JavaComponent) => setActive(c)

  return (
    <div>
      <PageHeader
        kicker="Component Registry"
        title="组件资产库"
        description="全网 Java 二方、三方组件台账：版本、许可证、漏洞与风险评分一体呈现。"
        index="02"
        actions={
          <Badge variant="accent" className="h-9 rounded-md px-4 text-xs">
            {COMPONENTS.length} 个核心组件 / {formatCompact(COMPONENTS.reduce((s, c) => s + c.downloads, 0))} 周下载
          </Badge>
        }
      />

      {/* toolbar */}
      <div className="mb-5 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
            }}
            placeholder="搜索组件名或 GroupId..."
            className="w-[280px]"
          />
          <Select
            value={sort}
            onValueChange={setSort}
            options={[
              { value: "risk", label: "按风险分" },
              { value: "vulns", label: "按漏洞数" },
              { value: "updated", label: "按更新时间" },
              { value: "name", label: "按字母序" },
            ]}
          />
          <div className="ml-auto flex items-center gap-2">
            <span className="font-mono text-[11px] text-faint">
              {filtered.length} 条结果
            </span>
            <div className="flex overflow-hidden rounded-md border border-line">
              <button
                onClick={() => setView("grid")}
                aria-label="卡片视图"
                className={cn(
                  "flex h-9 w-9 cursor-pointer items-center justify-center transition-colors",
                  view === "grid" ? "bg-accent text-accent-ink" : "text-muted hover:text-foreground",
                )}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setView("list")}
                aria-label="列表视图"
                className={cn(
                  "flex h-9 w-9 cursor-pointer items-center justify-center border-l border-line transition-colors",
                  view === "list" ? "bg-accent text-accent-ink" : "text-muted hover:text-foreground",
                )}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => (
            <FilterChip
              key={c}
              active={category === c}
              onClick={() => {
                setCategory(c)
                setPage(1)
              }}
            >
              {c}
            </FilterChip>
          ))}
        </div>
      </div>

      {/* content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="未匹配到组件"
          hint="尝试更换关键词或重置分类筛选条件。"
          actionLabel="重置筛选"
          onAction={() => {
            setQuery("")
            setCategory("全部")
          }}
        />
      ) : view === "grid" ? (
        <motion.div layout className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {pageItems.map((c) => (
            <ComponentCard key={c.id} component={c} onOpen={() => openDetail(c)} />
          ))}
        </motion.div>
      ) : (
        <Panel>
          <div className="grid grid-cols-[1.6fr_0.7fr_0.7fr_1fr_0.5fr_36px] gap-4 border-b border-line px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
            <span>组件 / GroupId</span>
            <span>分类</span>
            <span>版本</span>
            <span>漏洞分布</span>
            <span>风险</span>
            <span />
          </div>
          <div className="divide-y divide-line">
            {pageItems.map((c) => (
              <ComponentRow key={c.id} component={c} onOpen={() => openDetail(c)} />
            ))}
          </div>
        </Panel>
      )}

      {/* pagination */}
      {filtered.length > 0 && (
        <div className="mt-5 flex items-center justify-center gap-1.5">
          <Button variant="ghost" size="icon" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => setPage(p)}
              className={cn(
                "tnum h-9 w-9 cursor-pointer rounded-md font-mono text-xs transition-colors",
                p === safePage
                  ? "bg-accent font-bold text-accent-ink"
                  : "text-muted hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              {p}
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
