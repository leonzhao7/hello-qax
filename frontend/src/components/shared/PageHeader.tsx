import { motion } from "framer-motion"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function PageHeader({
  kicker,
  title,
  description,
  index,
  actions,
  className,
}: {
  kicker?: string
  title: string
  description?: string
  index?: string
  actions?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("relative mb-8", className)}>
      {index && (
        <span
          aria-hidden
          className="text-stroke pointer-events-none absolute -top-10 right-0 hidden select-none font-display text-[140px] font-bold leading-none tracking-mega lg:block"
        >
          {index}
        </span>
      )}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        {kicker && (
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 bg-accent" aria-hidden />
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.28em] text-muted">
              {kicker}
            </span>
          </div>
        )}
        <div className={cn("flex flex-wrap items-end justify-between gap-x-8 gap-y-4", kicker && "mt-3")}>
          <div>
            <h1 className="font-display text-4xl font-bold tracking-mega text-foreground md:text-[44px] md:leading-[1.05]">
              {title}
            </h1>
            {description && (
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{description}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2.5">{actions}</div>}
        </div>
      </motion.div>
    </div>
  )
}
