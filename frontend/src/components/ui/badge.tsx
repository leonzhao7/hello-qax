import type { HTMLAttributes } from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "border-line-strong bg-transparent text-muted",
        critical: "border-critical/35 bg-critical/10 text-critical",
        high: "border-high/35 bg-high/10 text-high",
        medium: "border-medium/35 bg-medium/10 text-medium",
        low: "border-low/35 bg-low/10 text-low",
        safe: "border-safe/35 bg-safe/10 text-safe",
        accent: "border-accent-line bg-accent-soft text-accent",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
)

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {
  dot?: boolean
}

export function Badge({ className, variant, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full bg-current"
          aria-hidden
        />
      )}
      {children}
    </span>
  )
}
