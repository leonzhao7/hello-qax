import { useEffect, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

function paginationItems(current: number, total: number): Array<number | string> {
  if (total <= 6) return Array.from({ length: total }, (_, index) => index + 1)
  const pages = Array.from(new Set([
    1,
    2,
    3,
    current,
    total - 2,
    total - 1,
    total,
  ].filter((value) => value >= 1 && value <= total))).sort((a, b) => a - b)
  const result: Array<number | string> = []
  pages.forEach((pageNumber, index) => {
    const previous = pages[index - 1]
    if (previous && pageNumber - previous > 1) result.push(`ellipsis-${previous}`)
    result.push(pageNumber)
  })
  return result
}

interface PaginationProps {
  page: number
  pageCount: number
  total: number
  onPageChange: (page: number) => void
  disabled?: boolean
  className?: string
}

export function Pagination({ page, pageCount, total, onPageChange, disabled = false, className }: PaginationProps) {
  const normalizedPageCount = Math.max(1, pageCount)
  const safePage = Math.min(Math.max(page, 1), normalizedPageCount)
  const [pageInput, setPageInput] = useState(String(safePage))

  useEffect(() => {
    setPageInput(String(safePage))
  }, [safePage])

  const jumpToPage = () => {
    const requestedPage = Number.parseInt(pageInput, 10)
    if (Number.isNaN(requestedPage)) {
      setPageInput(String(safePage))
      return
    }
    onPageChange(Math.min(Math.max(requestedPage, 1), normalizedPageCount))
  }

  return (
    <div className={cn("mt-5 flex flex-wrap items-center justify-end gap-1.5", className)}>
      <span className="mr-2 font-mono text-[11px] text-faint">共 {total} 条结果</span>
      <Button
        variant="ghost"
        size="icon"
        disabled={safePage <= 1 || disabled}
        onClick={() => onPageChange(safePage - 1)}
        aria-label="上一页"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      {paginationItems(safePage, normalizedPageCount).map((item) => typeof item === "number" ? (
        <button
          type="button"
          key={item}
          onClick={() => onPageChange(item)}
          disabled={disabled}
          className={`tnum h-9 w-9 cursor-pointer rounded-md font-mono text-xs transition-colors disabled:pointer-events-none disabled:opacity-40 ${item === safePage ? "bg-accent font-bold text-accent-ink" : "text-muted hover:bg-foreground/5 hover:text-foreground"}`}
          aria-label={`第 ${item} 页`}
          aria-current={item === safePage ? "page" : undefined}
        >
          {item}
        </button>
      ) : (
        <span key={item} className="flex h-9 w-7 items-center justify-center font-mono text-xs text-faint">...</span>
      ))}
      <Button
        variant="ghost"
        size="icon"
        disabled={safePage >= normalizedPageCount || disabled}
        onClick={() => onPageChange(safePage + 1)}
        aria-label="下一页"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
      <span className="ml-2 font-mono text-[11px] text-faint">跳转</span>
      <Input
        type="number"
        min={1}
        max={normalizedPageCount}
        value={pageInput}
        onChange={(event) => setPageInput(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") jumpToPage()
        }}
        disabled={disabled}
        className="h-9 w-16 px-2 text-center"
        aria-label="跳转到页码"
      />
    </div>
  )
}
