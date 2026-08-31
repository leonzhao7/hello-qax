import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { motion } from "framer-motion"
import {
  ChevronRight,
  CircleSlash,
  Crosshair,
  FilePlus2,
  Flame,
  ShieldAlert,
  Zap,
} from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { Panel } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Drawer } from "@/components/ui/modal"
import { SearchInput } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Segmented } from "@/components/ui/segmented"
import { Switch } from "@/components/ui/switch"
import { SeverityBadge, StatusBadge } from "@/components/shared/SeverityBadge"
import { EmptyState } from "@/components/shared/EmptyState"
import { RiskRing } from "@/components/shared/RiskRing"
import { useToast } from "@/components/ui/toast"
import { VULNERABILITIES, type Vulnerability } from "@/data/mock"
import {
  SEVERITY_META,
  cn,
  formatDate,
  type Severity,
  type VulnStatus,
} from "@/lib/utils"

/* ------------------------------- detail drawer ------------------------------ */

function VulnDetail({ vuln, onClose }: { vuln: Vulnerability | null; onClose: () => void }) {
  const toast = useToast()
  return (
    <Drawer open={!!vuln} onOpenChange={(o) => !o && onClose()}>
      {vuln && (
        <>
          <div className="border-b border-line bg-surface-2/60 px-7 pb-6 pt-7">
            <div className="flex items-center gap-2.5 pr-10">
              <SeverityBadge severity={vuln.severity} />
              <StatusBadge status={vuln.status} />
              {vuln.exploitAvailable && (
                <Badge variant="critical" dot>
                  <Flame className="h-3 w-3" />
                  公开利用
                </Badge>
              )}
            </div>
            <h2 className="mt-4 font-mono text-2xl font-bold tracking-tight text-foreground">
              {vuln.id}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{vuln.title}</p>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-7 py-6">
            {/* cvss + meta */}
            <div className="flex items-center gap-6 rounded-lg border border-line bg-surface-2/50 p-5">
              <RiskRing
                value={vuln.cvss}
                max={10}
                size={88}
                thickness={7}
                color={SEVERITY_META[vuln.severity].color}
                label="CVSS"
              />
              <div className="grid flex-1 grid-cols-2 gap-x-6 gap-y-3">
                {[
                  ["CWE 分类", vuln.cwe],
                  ["披露日期", formatDate(vuln.publishedAt)],
                  ["受影响版本", vuln.affectedVersions],
                  ["修复版本", vuln.fixedVersion],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">{label}</p>
                    <p className="mt-1 truncate font-mono text-xs font-medium text-foreground" title={value}>
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">缺陷描述</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{vuln.description}</p>
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">受影响应用</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {vuln.affectedApps.map((a) => (
                  <Badge key={a} variant="accent">
                    {a}
                  </Badge>
                ))}
              </div>
            </div>

            {/* timeline */}
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">处置时间线</p>
              <div className="relative mt-4 space-y-0 pl-6">
                <span className="absolute bottom-2 left-[5px] top-2 w-px bg-line" aria-hidden />
                {vuln.timeline.map((t) => (
                  <div key={t.label} className="relative flex items-center gap-3 py-2.5">
                    <span
                      className={cn(
                        "absolute -left-6 h-2.5 w-2.5 rounded-full border-2",
                        t.done ? "border-accent bg-accent" : "border-line-strong bg-surface",
                      )}
                    />
                    <span className="flex-1 text-xs text-foreground">{t.label}</span>
                    <span className="tnum font-mono text-[11px] text-faint">{t.date}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 border-t border-line bg-surface-2/60 px-7 py-4">
            <Button
              className="flex-1"
              onClick={() => toast(`已创建修复工单并关联 ${vuln.affectedApps.length} 个应用`)}
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              创建修复工单
            </Button>
            <Button variant="danger" onClick={() => toast(`${vuln.id} 已标记为忽略，等待安全委员会复核`, "info")}>
              <CircleSlash className="h-3.5 w-3.5" />
              忽略
            </Button>
          </div>
        </>
      )}
    </Drawer>
  )
}

/* ---------------------------------- page ----------------------------------- */

type SevFilter = "all" | Severity

export default function VulnerabilitiesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [sev, setSev] = useState<SevFilter>("all")
  const [status, setStatus] = useState<string>("all")
  const [query, setQuery] = useState("")
  const [exploitOnly, setExploitOnly] = useState(false)
  const [active, setActive] = useState<Vulnerability | null>(null)

  const focusId = searchParams.get("focus")
  useEffect(() => {
    if (focusId) {
      const v = VULNERABILITIES.find((x) => x.id === focusId)
      if (v) setActive(v)
      setSearchParams({}, { replace: true })
    }
  }, [focusId, setSearchParams])

  const counts = useMemo(() => {
    const c: Record<SevFilter, number> = { all: VULNERABILITIES.length, critical: 0, high: 0, medium: 0, low: 0 }
    for (const v of VULNERABILITIES) c[v.severity]++
    return c
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return VULNERABILITIES.filter(
      (v) =>
        (sev === "all" || v.severity === sev) &&
        (status === "all" || v.status === (status as VulnStatus)) &&
        (!exploitOnly || v.exploitAvailable) &&
        (q === "" ||
          v.id.toLowerCase().includes(q) ||
          v.title.toLowerCase().includes(q) ||
          v.componentName.toLowerCase().includes(q)),
    ).sort((a, b) => SEVERITY_META[a.severity].rank - SEVERITY_META[b.severity].rank || b.cvss - a.cvss)
  }, [sev, status, query, exploitOnly])

  return (
    <div>
      <PageHeader
        kicker="Threat Intelligence"
        title="漏洞情报库"
        description="收敛全网 CVE / CNVD 情报：利用状态、影响面与处置时间线逐项追踪。"
        index="03"
        actions={
          <Badge variant="critical" className="h-9 rounded-md px-4 text-xs" dot>
            {counts.critical} 个严重级情报在册
          </Badge>
        }
      />

      {/* toolbar */}
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <Segmented
          value={sev}
          onChange={(v) => setSev(v as SevFilter)}
          options={[
            { value: "all", label: "全部", count: counts.all },
            { value: "critical", label: "严重", count: counts.critical },
            { value: "high", label: "高危", count: counts.high },
            { value: "medium", label: "中危", count: counts.medium },
            { value: "low", label: "低危", count: counts.low },
          ]}
        />
        <Select
          value={status}
          onValueChange={setStatus}
          options={[
            { value: "all", label: "全部状态" },
            { value: "open", label: "待处理" },
            { value: "fixing", label: "修复中" },
            { value: "fixed", label: "已修复" },
            { value: "ignored", label: "已忽略" },
          ]}
        />
        <SearchInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索 CVE / 组件..."
          className="w-[240px]"
        />
        <label className="ml-auto flex cursor-pointer items-center gap-2.5">
          <Zap className={cn("h-3.5 w-3.5", exploitOnly ? "text-critical" : "text-faint")} />
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
            仅看可利用
          </span>
          <Switch checked={exploitOnly} onCheckedChange={setExploitOnly} />
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Crosshair}
          title="无匹配情报"
          hint="当前筛选组合下没有漏洞条目，试着放宽严重度或状态条件。"
          actionLabel="重置全部筛选"
          onAction={() => {
            setSev("all")
            setStatus("all")
            setQuery("")
            setExploitOnly(false)
          }}
        />
      ) : (
        <Panel>
          <div className="grid grid-cols-[150px_1fr_64px_96px_96px_84px_100px_32px] items-center gap-3 border-b border-line px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
            <span>CVE 编号</span>
            <span>漏洞标题 / 组件</span>
            <span className="text-right">CVSS</span>
            <span>严重度</span>
            <span>状态</span>
            <span>利用</span>
            <span>披露日期</span>
            <span />
          </div>
          <div className="divide-y divide-line">
            {filtered.map((v, i) => (
              <motion.button
                key={v.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.025, 0.3), duration: 0.3 }}
                onClick={() => setActive(v)}
                className="grid w-full cursor-pointer grid-cols-[150px_1fr_64px_96px_96px_84px_100px_32px] items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-accent-soft/60"
              >
                <span className="truncate font-mono text-xs font-semibold text-foreground">
                  {v.id}
                </span>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="truncate text-xs text-muted">{v.title}</span>
                  <span className="hidden shrink-0 font-mono text-[10px] text-faint lg:inline">
                    {v.componentName}
                  </span>
                </span>
                <span
                  className="tnum text-right font-mono text-sm font-bold"
                  style={{ color: SEVERITY_META[v.severity].color }}
                >
                  {v.cvss.toFixed(1)}
                </span>
                <span>
                  <SeverityBadge severity={v.severity} />
                </span>
                <span>
                  <StatusBadge status={v.status} />
                </span>
                <span>
                  {v.exploitAvailable ? (
                    <span className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-critical">
                      <Flame className="h-3 w-3" />
                      Wild
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] uppercase text-faint">N/A</span>
                  )}
                </span>
                <span className="tnum font-mono text-[11px] text-faint">
                  {formatDate(v.publishedAt)}
                </span>
                <ChevronRight className="h-4 w-4 text-faint" />
              </motion.button>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-line px-5 py-3">
            <span className="font-mono text-[11px] text-faint">
              共 {filtered.length} 条情报 / {VULNERABILITIES.length} 条在册
            </span>
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              <ShieldAlert className="h-3.5 w-3.5 text-accent" />
              每 30 分钟同步 NVD · GitHub Advisory · 私有源
            </span>
          </div>
        </Panel>
      )}

      <VulnDetail vuln={active} onClose={() => setActive(null)} />
    </div>
  )
}
