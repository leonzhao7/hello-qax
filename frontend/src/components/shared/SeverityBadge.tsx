import { Badge } from "@/components/ui/badge"
import { SEVERITY_META, STATUS_META, type Severity, type VulnStatus } from "@/lib/utils"

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const meta = SEVERITY_META[severity]
  return (
    <Badge variant={severity} dot className={className}>
      {meta.label}
    </Badge>
  )
}

export function StatusBadge({ status, className }: { status: VulnStatus; className?: string }) {
  const meta = STATUS_META[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] ${meta.className} ${className ?? ""}`}
    >
      {meta.label}
    </span>
  )
}
