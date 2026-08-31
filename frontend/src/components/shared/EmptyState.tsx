import type { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

export function EmptyState({
  icon: Icon,
  title,
  hint,
  actionLabel,
  onAction,
}: {
  icon: LucideIcon
  title: string
  hint?: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line-strong bg-surface/50 px-6 py-20 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-line bg-surface-2 text-faint">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="font-mono text-sm font-medium text-foreground">{title}</p>
        {hint && <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-faint">{hint}</p>}
      </div>
      {actionLabel && onAction && (
        <Button variant="outline" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
