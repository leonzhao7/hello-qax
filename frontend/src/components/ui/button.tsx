import { forwardRef, type ButtonHTMLAttributes } from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-mono text-xs font-medium uppercase tracking-[0.08em] transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-40 active:scale-[0.97] cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-accent text-accent-ink hover:brightness-110 hover:shadow-[0_0_24px_var(--accent-soft)]",
        outline:
          "border border-line-strong text-foreground hover:border-accent-line hover:bg-accent-soft hover:text-accent",
        ghost: "text-muted hover:bg-foreground/5 hover:text-foreground",
        danger: "bg-critical/15 text-critical border border-critical/30 hover:bg-critical/25",
      },
      size: {
        sm: "h-8 px-3",
        default: "h-9 px-4",
        lg: "h-11 px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
)
Button.displayName = "Button"
