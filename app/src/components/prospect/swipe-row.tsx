import { useRef, useState, type ReactNode } from "react"
import { ListPlusIcon, XIcon } from "lucide-react"

import { cn } from "@/lib/utils"

// Deslizar no celular: direita = shortlist, esquerda = descartar. Os botões do detalhe fazem o mesmo para quem não usa gesto.
// Decide pelo deslocamento (35% da largura) ou pela velocidade do dedo, como nos apps nativos.
export function SwipeRow({
  children,
  onRight,
  onLeft,
  rightLabel = "Shortlist",
  leftLabel = "Descartar",
  disabled,
}: {
  children: ReactNode
  onRight?: () => unknown
  onLeft?: () => unknown
  rightLabel?: string
  leftLabel?: string
  disabled?: boolean
}) {
  const [dx, setDxState] = useState(0)
  const dxRef = useRef(0) // valor atual, sem esperar o React redesenhar entre um movimento e o soltar
  const setDx = (v: number) => {
    dxRef.current = v
    setDxState(v)
  }
  const [leaving, setLeaving] = useState(false)
  const start = useRef<{
    x: number
    y: number
    t: number
    axis: "x" | "y" | null
    w: number
  } | null>(null)
  const moved = useRef(false)
  const last = useRef({ x: 0, t: 0, v: 0 })

  const reset = () => {
    start.current = null
    setDx(0)
  }

  return (
    <div className="relative overflow-hidden rounded-md">
      {dx !== 0 && (
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 flex items-center px-5 text-sm font-medium text-white",
            dx > 0 ? "justify-start bg-sky-600" : "justify-end bg-rose-600"
          )}
        >
          <span className="flex items-center gap-2">
            {dx > 0 ? (
              <ListPlusIcon className="size-4" />
            ) : (
              <XIcon className="size-4" />
            )}
            {dx > 0 ? rightLabel : leftLabel}
          </span>
        </div>
      )}
      <div
        style={{
          transform: `translate3d(${dx}px,0,0)`,
          transition: start.current
            ? "none"
            : "transform 220ms cubic-bezier(0.23, 1, 0.32, 1)",
        }}
        className="relative touch-pan-y bg-background"
        onClickCapture={(e) => {
          if (moved.current) {
            e.preventDefault()
            e.stopPropagation()
            moved.current = false
          }
        }}
        onPointerDown={(e) => {
          if (disabled || leaving || e.pointerType === "mouse") return
          moved.current = false
          start.current = {
            x: e.clientX,
            y: e.clientY,
            t: e.timeStamp,
            axis: null,
            w: e.currentTarget.offsetWidth,
          }
          last.current = { x: e.clientX, t: e.timeStamp, v: 0 }
        }}
        onPointerMove={(e) => {
          const s = start.current
          if (!s) return
          const mx = e.clientX - s.x
          const my = e.clientY - s.y
          if (!s.axis) {
            if (Math.abs(mx) < 8 && Math.abs(my) < 8) return
            s.axis = Math.abs(mx) > Math.abs(my) ? "x" : "y"
            if (s.axis === "x") {
              try {
                e.currentTarget.setPointerCapture(e.pointerId)
              } catch {
                // ponteiro já solto: segue sem captura
              }
            }
          }
          if (s.axis !== "x") return
          moved.current = true
          const dt = Math.max(1, e.timeStamp - last.current.t)
          last.current = {
            x: e.clientX,
            t: e.timeStamp,
            v: (e.clientX - last.current.x) / dt,
          }
          // Sem ação para um lado: resiste, como uma borracha.
          const allowed = (mx > 0 && onRight) || (mx < 0 && onLeft)
          setDx(allowed ? mx : mx * 0.15)
        }}
        onPointerUp={() => {
          const s = start.current
          if (!s || s.axis !== "x") return reset()
          const v = last.current.v
          const dx = dxRef.current
          const go =
            Math.abs(dx) > s.w * 0.35 ||
            (Math.abs(v) > 0.6 && Math.abs(dx) > 40)
          const action = dx > 0 ? onRight : onLeft
          if (!go || !action || Math.sign(v || dx) !== Math.sign(dx))
            return reset()
          start.current = null
          setLeaving(true)
          setDx(Math.sign(dx) * s.w)
          // Espera a confirmação: cancelou, a linha volta ao lugar.
          setTimeout(() => {
            void Promise.resolve(action()).finally(() => {
              setLeaving(false)
              setDx(0)
            })
          }, 200)
        }}
        onPointerCancel={reset}
      >
        {children}
      </div>
    </div>
  )
}
