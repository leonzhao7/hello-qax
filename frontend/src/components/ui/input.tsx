import { forwardRef, type InputHTMLAttributes } from "react"
import { Search } from "lucide-react"
import { cn } from "@/lib/utils"

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-9 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm text-foreground placeholder:text-faint transition-colors outline-none focus:border-accent-line focus:bg-surface-2",
        className,
      )}
      {...props}
    />
  ),
)
Input.displayName = "Input"

export function SearchInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
      <Input className="pl-9" {...props} />
    </div>
  )
}
