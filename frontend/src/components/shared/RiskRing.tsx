import { motion } from "framer-motion"
import { cn } from "@/lib/utils"

/** 环形风险量表：value 0-100 */
export function RiskRing({
  value,
  max = 100,
  size = 76,
  thickness = 6,
  color,
  label,
  className,
}: {
  value: number
  max?: number
  size?: number
  thickness?: number
  color: string
  label?: string
  className?: string
}) {
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  const pct = Math.min(value / max, 1)

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--line)"
          strokeWidth={thickness}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          whileInView={{ strokeDashoffset: c * (1 - pct) }}
          viewport={{ once: true }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum font-mono text-sm font-semibold leading-none" style={{ color }}>
          {value}
        </span>
        {label && <span className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-faint">{label}</span>}
      </div>
    </div>
  )
}
