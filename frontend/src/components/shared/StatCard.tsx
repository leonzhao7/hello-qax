import { motion } from "framer-motion"
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react"
import { useCountUp } from "@/hooks/useCountUp"
import { cn } from "@/lib/utils"

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const w = 88
  const h = 30
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w
    const y = h - 2 - ((v - min) / range) * (h - 6)
    return [x, y] as const
  })
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")
  const area = `${line} L${w},${h} L0,${h} Z`

  return (
    <svg width={w} height={h} className="overflow-visible">
      <motion.path
        d={area}
        fill={color}
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 0.1 }}
        viewport={{ once: true }}
        transition={{ duration: 1, delay: 0.4 }}
      />
      <motion.path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.2, ease: "easeOut" }}
      />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2.5} fill={color} />
    </svg>
  )
}

export function StatCard({
  label,
  value,
  decimals = 0,
  unit,
  delta,
  deltaPositive = true,
  spark,
  color,
  icon: Icon,
}: {
  label: string
  value: number
  decimals?: number
  unit?: string
  delta?: string
  deltaPositive?: boolean
  spark: number[]
  color: string
  icon: LucideIcon
}) {
  const format = (v: number) =>
    v.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  const numRef = useCountUp(value, format)

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
      className="group relative overflow-hidden rounded-lg border border-line bg-surface p-5 transition-all duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-[0_8px_32px_rgba(0,0,0,0.25)]"
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: color }}
      />
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-muted">
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">{label}</span>
        </div>
        {delta && (
          <span
            className={cn(
              "flex items-center gap-0.5 font-mono text-[10px] tnum",
              deltaPositive ? "text-safe" : "text-critical",
            )}
          >
            {deltaPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {delta}
          </span>
        )}
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="flex items-baseline gap-1.5">
          <span
            ref={numRef}
            className="tnum font-display text-[34px] font-bold leading-none tracking-mega text-foreground"
          />
          {unit && <span className="font-mono text-[10px] uppercase text-faint">{unit}</span>}
        </div>
        <Sparkline data={spark} color={color} />
      </div>
    </motion.div>
  )
}
