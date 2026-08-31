import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Pie,
  PieChart,
  Cell,
} from "recharts"
import { motion } from "framer-motion"
import { SEVERITY_DIST, TREND_DATA } from "@/data/mock"
import { SEVERITY_META, type Severity } from "@/lib/utils"

/* ------------------------------ shared tip ------------------------------ */

interface TipEntry {
  name?: string
  value?: number | string
  color?: string
  dataKey?: string | number
}

function ChartTip({
  active,
  payload,
  label,
  suffix,
}: {
  active?: boolean
  payload?: TipEntry[]
  label?: string | number
  suffix?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border border-line-strong bg-surface-2/95 px-3 py-2 shadow-xl backdrop-blur">
      {label !== undefined && (
        <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{label}</p>
      )}
      <div className="space-y-1">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center gap-2 font-mono text-xs">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
            <span className="text-muted">{p.name}</span>
            <span className="tnum ml-auto pl-4 font-semibold text-foreground">
              {p.value}
              {suffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

const AXIS_STYLE = {
  tick: { fill: "var(--faint)", fontSize: 10, fontFamily: "JetBrains Mono, monospace" },
  stroke: "var(--line)",
}

/* ------------------------------ trend area ------------------------------ */

export function TrendArea({ height = 264 }: { height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={TREND_DATA} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="gDisc" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--critical)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--critical)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gPatch" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--safe)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--safe)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 6" stroke="var(--line)" vertical={false} />
        <XAxis dataKey="month" axisLine={{ stroke: "var(--line)" }} tickLine={false} {...AXIS_STYLE} dy={6} />
        <YAxis axisLine={false} tickLine={false} {...AXIS_STYLE} width={40} />
        <Tooltip content={<ChartTip suffix=" 项" />} cursor={{ stroke: "var(--line-strong)" }} />
        <Area
          type="monotone"
          dataKey="discovered"
          name="新发现"
          stroke="var(--critical)"
          strokeWidth={2}
          fill="url(#gDisc)"
          isAnimationActive={false}
        />
        <Area
          type="monotone"
          dataKey="patched"
          name="已修复"
          stroke="var(--safe)"
          strokeWidth={2}
          fill="url(#gPatch)"
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/* ---------------------------- severity donut ---------------------------- */

export function SeverityDonut({ height = 264 }: { height?: number }) {
  const total = SEVERITY_DIST.reduce((s, d) => s + d.count, 0)
  const data = SEVERITY_DIST.map((d) => ({
    name: SEVERITY_META[d.severity].label,
    value: d.count,
    color: SEVERITY_META[d.severity].color,
  }))

  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip content={<ChartTip suffix=" 项" />} />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="62%"
            outerRadius="88%"
            paddingAngle={3}
            cornerRadius={4}
            strokeWidth={0}
            isAnimationActive={false}
          >
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum font-display text-4xl font-bold tracking-mega text-foreground">{total}</span>
        <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-faint">待处理漏洞</span>
      </div>
    </div>
  )
}

export function SeverityLegend() {
  const total = SEVERITY_DIST.reduce((s, d) => s + d.count, 0)
  return (
    <div className="space-y-3">
      {SEVERITY_DIST.map((d) => {
        const meta = SEVERITY_META[d.severity]
        const pct = (d.count / total) * 100
        return (
          <div key={d.severity} className="flex items-center gap-3">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: meta.color }} />
            <span className="w-8 shrink-0 font-mono text-xs text-muted">{meta.label}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
              <motion.div
                className="h-full rounded-full"
                style={{ background: meta.color }}
                initial={{ width: 0 }}
                whileInView={{ width: `${pct}%` }}
                viewport={{ once: true }}
                transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <span className="tnum w-8 shrink-0 text-right font-mono text-xs font-semibold text-foreground">
              {d.count}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/* ------------------------------ risk bars ------------------------------- */

export interface RiskBar {
  name: string
  sub?: string
  score: number
  color: string
}

export function TopRiskBars({ items }: { items: RiskBar[] }) {
  return (
    <div className="space-y-4">
      {items.map((item, i) => (
        <div key={item.name} className="group">
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="tnum font-mono text-[10px] text-faint">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="truncate font-mono text-xs font-medium text-foreground">
                {item.name}
              </span>
              {item.sub && (
                <span className="hidden truncate font-mono text-[10px] text-faint sm:block">
                  {item.sub}
                </span>
              )}
            </div>
            <span className="tnum shrink-0 font-mono text-xs font-bold" style={{ color: item.color }}>
              {item.score}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-line">
            <motion.div
              className="h-full rounded-full"
              style={{ background: item.color }}
              initial={{ width: 0 }}
              whileInView={{ width: `${item.score}%` }}
              viewport={{ once: true }}
              transition={{ duration: 1, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------ app radar ------------------------------- */

const RADAR_DATA = [
  { axis: "依赖健康", gateway: 42, user: 88 },
  { axis: "补丁时效", gateway: 38, user: 82 },
  { axis: "暴露控制", gateway: 55, user: 90 },
  { axis: "扫描覆盖", gateway: 76, user: 94 },
  { axis: "响应速度", gateway: 60, user: 85 },
]

export function AppRiskRadar({ height = 264 }: { height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={RADAR_DATA} outerRadius="72%">
        <PolarGrid stroke="var(--line)" />
        <PolarAngleAxis
          dataKey="axis"
          tick={{ fill: "var(--muted)", fontSize: 10, fontFamily: "JetBrains Mono, monospace" }}
        />
        <Radar
          name="gateway-api"
          dataKey="gateway"
          stroke="var(--critical)"
          strokeWidth={2}
          fill="var(--critical)"
          fillOpacity={0.14}
          isAnimationActive={false}
        />
        <Radar
          name="user-service"
          dataKey="user"
          stroke="var(--safe)"
          strokeWidth={2}
          fill="var(--safe)"
          fillOpacity={0.1}
          isAnimationActive={false}
        />
        <Tooltip content={<ChartTip suffix="" />} />
      </RadarChart>
    </ResponsiveContainer>
  )
}

export type { Severity }
