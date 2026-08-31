import { useNavigate } from "react-router-dom"
import { Crosshair } from "lucide-react"
import { EmptyState } from "@/components/shared/EmptyState"

export default function NotFound() {
  const navigate = useNavigate()
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6">
      <span className="text-stroke font-display text-[120px] font-bold leading-none tracking-mega">
        404
      </span>
      <EmptyState
        icon={Crosshair}
        title="信号丢失 — 该坐标不在防御网格内"
        hint="请求的页面坐标未注册到网格拓扑，请返回总览重新校准。"
        actionLabel="返回总览"
        onAction={() => navigate("/")}
      />
    </div>
  )
}
