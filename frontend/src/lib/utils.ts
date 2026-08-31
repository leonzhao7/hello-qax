import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatNumber(n: number) {
  return n.toLocaleString("en-US")
}

export function formatCompact(n: number) {
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)} 亿`
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)} 万`
  if (n >= 1000) return `${(n / 1000).toFixed(1)} k`
  return String(n)
}

export function formatDate(iso: string) {
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return "刚刚"
  if (minutes < 60) return `${minutes} 分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} 天前`
  const months = Math.floor(days / 30)
  if (months < 12) return `${months} 个月前`
  return `${Math.floor(months / 12)} 年前`
}

export type Severity = "critical" | "high" | "medium" | "low"
export type VulnStatus = "open" | "fixing" | "fixed" | "ignored"

export const SEVERITY_META: Record<
  Severity,
  { label: string; color: string; bgVar: string; rank: number }
> = {
  critical: { label: "严重", color: "var(--critical)", bgVar: "--critical", rank: 0 },
  high: { label: "高危", color: "var(--high)", bgVar: "--high", rank: 1 },
  medium: { label: "中危", color: "var(--medium)", bgVar: "--medium", rank: 2 },
  low: { label: "低危", color: "var(--low)", bgVar: "--low", rank: 3 },
}

export const STATUS_META: Record<VulnStatus, { label: string; className: string }> = {
  open: { label: "待处理", className: "text-critical border-critical/30 bg-critical/10" },
  fixing: { label: "修复中", className: "text-medium border-medium/30 bg-medium/10" },
  fixed: { label: "已修复", className: "text-safe border-safe/30 bg-safe/10" },
  ignored: { label: "已忽略", className: "text-faint border-line-strong bg-transparent" },
}

export type VulnCounts = { critical: number; high: number; medium: number; low: number }

export function totalVulns(v: VulnCounts) {
  return v.critical + v.high + v.medium + v.low
}

export function riskTone(score: number): Severity | "safe" {
  if (score >= 80) return "critical"
  if (score >= 60) return "high"
  if (score >= 40) return "medium"
  return "safe"
}

export function riskColor(score: number) {
  const tone = riskTone(score)
  if (tone === "safe") return "var(--safe)"
  return SEVERITY_META[tone].color
}
