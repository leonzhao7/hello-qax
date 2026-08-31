import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

function CloseButton() {
  return (
    <DialogPrimitive.Close
      className="absolute right-4 top-4 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-line bg-surface text-muted transition-all hover:border-line-strong hover:text-foreground"
      aria-label="关闭"
    >
      <X className="h-4 w-4" />
    </DialogPrimitive.Close>
  )
}

function HiddenTitle({ text }: { text: string }) {
  return <DialogPrimitive.Title className="sr-only">{text}</DialogPrimitive.Title>
}

/** 居中模态窗：Radix a11y + 纯 CSS 入场动画（合成器驱动，永不冻结） */
export function Modal({
  open,
  onOpenChange,
  children,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {open && (
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 animate-fade-in bg-black/55 backdrop-blur-[6px]" />
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8">
            <DialogPrimitive.Content
              className={cn(
                "pointer-events-auto animate-modal-in relative max-h-[88vh] w-full max-w-2xl overflow-hidden rounded-lg border border-line-strong bg-surface shadow-2xl shadow-black/40",
                className,
              )}
            >
              <HiddenTitle text="VULNGRID 对话框" />
              {children}
              <CloseButton />
            </DialogPrimitive.Content>
          </div>
        </DialogPrimitive.Portal>
      )}
    </DialogPrimitive.Root>
  )
}

/** 右侧滑出抽屉 */
export function Drawer({
  open,
  onOpenChange,
  children,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {open && (
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 animate-fade-in bg-black/55 backdrop-blur-[6px]" />
          <DialogPrimitive.Content
            className={cn(
              "animate-drawer-in fixed inset-y-0 right-0 z-50 flex w-full max-w-[560px] flex-col overflow-hidden border-l border-line-strong bg-surface shadow-2xl shadow-black/40",
              className,
            )}
          >
            <HiddenTitle text="VULNGRID 详情面板" />
            {children}
            <CloseButton />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      )}
    </DialogPrimitive.Root>
  )
}

export const ModalTitle = DialogPrimitive.Title
export const ModalDescription = DialogPrimitive.Description
