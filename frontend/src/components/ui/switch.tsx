import * as SwitchPrimitive from "@radix-ui/react-switch"
import { cn } from "@/lib/utils"

export function Switch({
  checked,
  onCheckedChange,
  className,
}: {
  checked: boolean
  onCheckedChange: (v: boolean) => void
  className?: string
}) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      className={cn(
        "relative h-5 w-9 shrink-0 cursor-pointer rounded-full border border-line-strong bg-surface transition-colors outline-none data-[state=checked]:border-accent-line data-[state=checked]:bg-accent-soft",
        className,
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "block h-3.5 w-3.5 translate-x-[3px] rounded-full bg-muted transition-transform duration-200",
          "data-[state=checked]:translate-x-[19px] data-[state=checked]:bg-accent",
        )}
      />
    </SwitchPrimitive.Root>
  )
}
