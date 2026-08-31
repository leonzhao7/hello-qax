import { createContext, useCallback, useContext, useState } from "react"
import { CheckCircle2, Info } from "lucide-react"

type ToastKind = "success" | "info"
interface ToastItem {
  id: number
  kind: ToastKind
  message: string
}

const ToastContext = createContext<(message: string, kind?: ToastKind) => void>(() => {})

let seq = 0

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const push = useCallback((message: string, kind: ToastKind = "success") => {
    const id = ++seq
    setItems((prev) => [...prev, { id, kind, message }])
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id))
    }, 3000)
  }, [])

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-6 right-6 z-[90] flex flex-col items-end gap-2">
        <div aria-live="polite">
          {items.map((t) => (
            <div
              key={t.id}
              className="animate-toast-in pointer-events-auto mb-2 flex items-center gap-2.5 rounded-md border border-line-strong bg-surface-2 px-4 py-3 shadow-xl shadow-black/30"
            >
              {t.kind === "success" ? (
                <CheckCircle2 className="h-4 w-4 text-safe" />
              ) : (
                <Info className="h-4 w-4 text-low" />
              )}
              <span className="font-mono text-xs text-foreground">{t.message}</span>
            </div>
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
