import { motion } from "framer-motion"
import {
  ArrowUpRight,
  Boxes,
  Bug,
  Download,
  EyeOff,
  Flame,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react"
import { PageHeader } from "@/components/shared/PageHeader"
import { StatCard } from "@/components/shared/StatCard"
import { CveTicker } from "@/components/shared/CveTicker"
import { Panel, PanelHeader, PanelBody } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/toast"
import { TrendArea, SeverityDonut, SeverityLegend, TopRiskBars, AppRiskRadar, type RiskBar } from "@/components/charts"
import { ACTIVITY, COMPONENTS, OVERVIEW, SLA_METRICS } from "@/data/mock"
import { riskColor } from "@/lib/utils"

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

const rise = (i: number) => ({
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-40px" },
  transition: { duration: 0.55, delay: i * 0.06, ease: EASE },
})

const ACTIVITY_ICONS = {
  scan: ScanLine,
  cve: ShieldAlert,
  patch: RefreshCw,
  import: Download,
  ignore: EyeOff,
} as const

const ACTIVITY_COLORS = {
  scan: "var(--low)",
  cve: "var(--critical)",
  patch: "var(--safe)",
  import: "var(--accent)",
  ignore: "var(--faint)",
} as const

export default function Dashboard() {
  const toast = useToast()

  const topRisk: RiskBar[] = [...COMPONENTS]
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 6)
    .map((c) => ({
      name: c.name,
      sub: c.groupId,
      score: c.riskScore,
      color: riskColor(c.riskScore),
    }))

  return (
    <div>
      <PageHeader
        kicker="Grid Overview"
        title="供应链防御态势"
        description="汇聚全网 Java 组件清单、漏洞情报与应用暴露面，实时输出供应链风险态势与处置进度。"
        index="01"
        actions={
          <>
            <Button variant="outline" onClick={() => toast("已提交全网格扫描任务，预计 6 分钟完成", "info")}>
              <ScanLine className="h-3.5 w-3.5" />
              全网扫描
            </Button>
            <Button onClick={() => toast("第 35 周供应链防御周报已开始生成")}>
              生成周报
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </>
        }
      />

      <motion.div {...rise(0)}>
        <CveTicker />
      </motion.div>

      {/* stat row */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="活动组件"
          value={OVERVIEW.components}
          delta="+3.2%"
          color="var(--accent)"
          icon={Boxes}
          spark={[980, 1020, 1080, 1130, 1170, 1210, 1246, 1284]}
        />
        <StatCard
          label="未关闭漏洞"
          value={OVERVIEW.openVulns}
          delta="+12.4%"
          deltaPositive={false}
          color="var(--critical)"
          icon={Bug}
          spark={[52, 48, 55, 44, 47, 58, 55, 61]}
        />
        <StatCard
          label="严重暴露"
          value={OVERVIEW.criticalExposed}
          delta="+2"
          deltaPositive={false}
          color="var(--high)"
          icon={Flame}
          spark={[3, 4, 3, 5, 4, 5, 4, 6]}
        />
        <StatCard
          label="网格安全评分"
          value={OVERVIEW.securityScore}
          decimals={1}
          unit="/ 100"
          delta="+1.8"
          color="var(--safe)"
          icon={ShieldCheck}
          spark={[79, 80, 82, 81, 84, 85, 86, 87.4]}
        />
      </div>

      {/* trend + severity */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <motion.div {...rise(1)} className="lg:col-span-8">
          <Panel className="h-full">
            <PanelHeader
              title="风险趋势 · Risk Trend"
              icon={<ShieldAlert className="h-3.5 w-3.5" />}
              actions={
                <div className="flex items-center gap-4 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm bg-critical" /> 新发现
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm bg-safe" /> 已修复
                  </span>
                </div>
              }
            />
            <PanelBody className="pt-2">
              <TrendArea />
            </PanelBody>
          </Panel>
        </motion.div>

        <motion.div {...rise(2)} className="lg:col-span-4">
          <Panel className="h-full">
            <PanelHeader title="严重度分布 · Severity" icon={<Bug className="h-3.5 w-3.5" />} />
            <PanelBody className="pt-2">
              <SeverityDonut height={188} />
              <div className="mt-4 border-t border-line pt-4">
                <SeverityLegend />
              </div>
            </PanelBody>
          </Panel>
        </motion.div>
      </div>

      {/* bars + radar + feed */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <motion.div {...rise(3)} className="lg:col-span-5">
          <Panel className="h-full">
            <PanelHeader title="组件风险榜 · Top Risk" icon={<Flame className="h-3.5 w-3.5" />} />
            <PanelBody>
              <TopRiskBars items={topRisk} />
            </PanelBody>
          </Panel>
        </motion.div>

        <motion.div {...rise(4)} className="lg:col-span-4">
          <Panel className="h-full">
            <PanelHeader title="应用风险剖面 · Radar" icon={<ScanLine className="h-3.5 w-3.5" />} />
            <PanelBody className="pt-0">
              <AppRiskRadar />
              <div className="mt-2 flex items-center justify-center gap-5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-critical" /> gateway-api
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-safe" /> user-service
                </span>
              </div>
            </PanelBody>
          </Panel>
        </motion.div>

        <motion.div {...rise(5)} className="lg:col-span-3">
          <Panel className="h-full">
            <PanelHeader title="实时动态 · Feed" icon={<ScanLine className="h-3.5 w-3.5" />} />
            <PanelBody className="space-y-4 px-4 py-4">
              {ACTIVITY.map((a, i) => {
                const Icon = ACTIVITY_ICONS[a.kind]
                return (
                  <motion.div
                    key={a.id}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.05, duration: 0.4 }}
                    className="group flex gap-3"
                  >
                    <span
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line"
                      style={{ color: ACTIVITY_COLORS[a.kind] }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1 border-b border-line pb-3.5 group-last:border-0 group-last:pb-0">
                      <p className="text-xs font-medium leading-snug text-foreground">{a.title}</p>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-faint">
                        {a.detail}
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-faint">{a.time}</p>
                    </div>
                  </motion.div>
                )
              })}
            </PanelBody>
          </Panel>
        </motion.div>
      </div>

      {/* SLA + CTA */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <motion.div {...rise(6)} className="lg:col-span-8">
          <Panel className="h-full">
            <PanelHeader title="处置 SLA · Compliance" icon={<ShieldCheck className="h-3.5 w-3.5" />} />
            <PanelBody className="grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-2">
              {SLA_METRICS.map((m, i) => (
                <div key={m.label}>
                  <div className="mb-2 flex items-baseline justify-between">
                    <span className="text-xs text-muted">{m.label}</span>
                    <span className="tnum font-mono text-lg font-bold text-foreground">{m.value}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-line">
                    <motion.div
                      className="h-full rounded-full bg-accent"
                      initial={{ width: 0 }}
                      whileInView={{ width: `${m.value}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              ))}
            </PanelBody>
          </Panel>
        </motion.div>

        <motion.div {...rise(7)} className="lg:col-span-4">
          <button
            onClick={() => toast("第 35 周供应链防御周报已开始生成")}
            className="group relative flex h-full w-full cursor-pointer flex-col justify-between overflow-hidden rounded-lg bg-accent p-6 text-left transition-transform duration-300 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-accent-ink/70">
                Weekly Report
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-md border border-accent-ink/20 text-accent-ink transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1">
                <ArrowUpRight className="h-5 w-5" />
              </span>
            </div>
            <div>
              <p className="font-display text-[26px] font-bold leading-tight tracking-mega text-accent-ink">
                GRID
                <br />
                REPORT_035
              </p>
              <p className="mt-2 text-xs leading-relaxed text-accent-ink/70">
                生成第 35 周供应链防御周报，覆盖 1,284 个组件与 8 个应用。
              </p>
            </div>
          </button>
        </motion.div>
      </div>
    </div>
  )
}
