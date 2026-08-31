import { useEffect, useRef } from "react"

/**
 * 数字滚动动画（命令式）：rAF 直写 DOM 文本，不触发 React 重渲染，
 * 避免与路由切换 / 图表动画争抢主线程导致导航卡顿。
 */
export function useCountUp(
  target: number,
  format: (v: number) => string,
  duration = 1100,
) {
  const ref = useRef<HTMLSpanElement | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduced) {
      el.textContent = format(target)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1)
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p)
      el.textContent = format(target * eased)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration])

  return ref
}
