import { motion } from "framer-motion"
import { cn } from "@/lib/utils"

export interface SegmentedOption {
  value: string
  label: string
  count?: number
}

/** 滑块式分段选择器（framer-motion layoutId 物理滑动） */
export function Segmented({
  value,
  onChange,
  options,
  className,
}: {
  value: string
  onChange: (v: string) => void
  options: SegmentedOption[]
  className?: string
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border border-line bg-surface p-0.5",
        className,
      )}
      role="tablist"
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative cursor-pointer rounded-[5px] px-3 py-1.5 font-mono text-xs tracking-[0.06em] transition-colors duration-200",
              active ? "text-accent-ink" : "text-muted hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${options.map((x) => x.value).join("-")}`}
                className="absolute inset-0 rounded-[5px] bg-accent"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {o.label}
              {o.count !== undefined && (
                <span className={cn("text-[10px] tnum", active ? "opacity-70" : "text-faint")}>
                  {o.count}
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** 筛选圆角 chip */
export function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 font-mono text-xs tracking-[0.06em] transition-all duration-200",
        active
          ? "border-accent-line bg-accent-soft text-accent"
          : "border-line text-muted hover:border-line-strong hover:text-foreground",
      )}
    >
      {children}
    </button>
  )
}
