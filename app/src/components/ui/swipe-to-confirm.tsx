// Origem: 21st.dev "Swipe to Confirm" (@romanvasnev, id 40215). Adaptado: só o trilho (a gaveta é a do app),
// textos em português, fonte e cores do tema. Usar apenas em ações que não dá para desfazer.
import * as React from "react"
import { cn } from "cn"

const T = {
  label: "var(--color-foreground)",
  tertiary: "color-mix(in oklab, var(--color-muted-foreground) 55%, transparent)",
  fill: "var(--color-muted)",
  primary: "var(--color-primary)",
  primaryInk: "var(--color-primary-foreground)",
  green: "oklch(0.627 0.194 149.214)",
  red: "var(--color-destructive)",
  card: "var(--color-popover)",
}

const EASE = "cubic-bezier(.2,.9,.25,1)"
const SPRING = "cubic-bezier(.34,1.56,.64,1)"

const CSS = `
@keyframes stc-shine{from{background-position:100% 0}to{background-position:-150% 0}}
@keyframes stc-spin{to{transform:rotate(360deg)}}
@keyframes stc-draw{to{stroke-dashoffset:0}}
`

const buzz = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p)
  } catch {
    /* sem suporte */
  }
}

type SwipeState = "idle" | "loading" | "done" | "error"

export type SwipeToConfirmProps = {
  /** Texto no trilho. */
  label?: string
  /** Texto depois do sucesso. */
  doneLabel?: string
  /** Texto quando onConfirm falha sem mensagem. */
  errorLabel?: string
  /** Cor do botão e do preenchimento. Padrão: a primária do tema. */
  color?: string
  /** Quanto (0–1) o botão precisa andar para confirmar. */
  threshold?: number
  /** Roda ao confirmar; o indicador gira enquanto a promessa não termina, e um erro mostra a falha. */
  onConfirm?: () => Promise<unknown> | unknown
  /** Chamado quando o estado de concluído aparece. */
  onDone?: () => void
  disabled?: boolean
  /** Ícone dentro do botão. */
  icon?: React.ReactNode
  className?: string
}

export function SwipeToConfirm({
  label = "Deslize para confirmar",
  doneLabel = "Feito",
  errorLabel = "Algo deu errado",
  color,
  threshold = 0.85,
  onConfirm,
  onDone,
  disabled = false,
  icon,
  className,
}: SwipeToConfirmProps) {
  const t = T
  const tint = color ?? t.primary
  const knobInk = color ? "#fff" : t.primaryInk
  const [state, setState] = React.useState<SwipeState>("idle")
  const [error, setError] = React.useState("")

  const trackRef = React.useRef<HTMLDivElement>(null)
  const knobRef = React.useRef<HTMLDivElement>(null)
  const fillRef = React.useRef<HTMLDivElement>(null)
  const labelRef = React.useRef<HTMLDivElement>(null)
  const s = React.useRef({ x: 0, v: 0, max: 0, drag: false, start: 0, base: 0, raf: 0, tick: 0 })

  const paint = React.useCallback(() => {
    const { x, max } = s.current
    const p = max > 0 ? Math.max(0, Math.min(1, x / max)) : 0
    if (knobRef.current) {
      knobRef.current.style.transform = `translateX(${x}px)`
      knobRef.current.setAttribute("aria-valuenow", String(Math.round(p * 100)))
    }
    if (fillRef.current) {
      fillRef.current.style.width = `${Math.max(64, x + 64)}px`
      fillRef.current.style.opacity = String(0.22 + p * 0.33)
    }
    // O texto some conforme o botão passa por cima dele, como o "deslize para desbloquear".
    if (labelRef.current)
      labelRef.current.style.setProperty("--fade", String(Math.max(0, 1 - p * 1.8)))
  }, [])

  const measure = () => {
    const tr = trackRef.current
    const kn = knobRef.current
    if (tr && kn) s.current.max = tr.offsetWidth - kn.offsetWidth - 8
  }

  const animateTo = (target: number, after?: () => void) => {
    cancelAnimationFrame(s.current.raf)
    const step = () => {
      const st = s.current
      st.v = (st.v + (target - st.x) * 0.18) * 0.62
      st.x += st.v
      if (Math.abs(target - st.x) < 0.3 && Math.abs(st.v) < 0.3) {
        st.x = target
        paint()
        after?.()
        return
      }
      paint()
      st.raf = requestAnimationFrame(step)
    }
    s.current.raf = requestAnimationFrame(step)
  }

  React.useEffect(() => {
    const ro = new ResizeObserver(() => {
      measure()
      if (state === "loading" || state === "done") s.current.x = s.current.max
      paint()
    })
    if (trackRef.current) ro.observe(trackRef.current)
    const st = s.current
    return () => {
      ro.disconnect()
      cancelAnimationFrame(st.raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const confirm = async () => {
    setState("loading")
    setError("")
    animateTo(s.current.max)
    buzz([10, 40, 10])
    try {
      await onConfirm?.()
      setState("done")
      buzz(30)
      onDone?.()
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : errorLabel)
      setState("error")
      buzz([30, 60, 30])
      // Treme e volta para o começo.
      knobRef.current?.parentElement?.animate(
        [0, -8, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 420, easing: "ease-out" }
      )
      setTimeout(() => {
        animateTo(0, () => setState((x) => (x === "error" ? "idle" : x)))
      }, 450)
    }
  }

  const busy = state === "loading" || state === "done"
  const off = disabled || busy

  return (
    // data-base-ui-swipe-ignore: arrastar o botão não pode puxar a gaveta junto.
    <div className={className} data-base-ui-swipe-ignore="">
      <style>{CSS}</style>
      <div
        ref={trackRef}
        className="relative h-16 overflow-hidden rounded-full select-none"
        style={{
          background: state === "done" ? t.green : t.fill,
          transition: "background-color .35s",
          touchAction: "none",
          opacity: disabled ? 0.5 : 1,
        }}
      >
        {/* preenchimento que termina logo atrás do botão */}
        <div
          className="absolute inset-0"
          style={{ opacity: state === "done" || state === "error" ? 0 : 1, transition: "opacity .3s" }}
        >
          <div
            ref={fillRef}
            className="absolute top-0 bottom-0 left-0 w-16 rounded-full"
            style={{ background: tint, opacity: 0.22 }}
          />
        </div>

        <div
          ref={labelRef}
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center pl-14 text-base font-semibold"
          style={{
            opacity: state === "idle" ? "var(--fade, 1)" : 0,
            transition: "opacity .2s",
            background: `linear-gradient(90deg, ${t.tertiary} 0%, ${t.tertiary} 40%, ${t.label} 50%, ${t.tertiary} 60%, ${t.tertiary} 100%) 0 0/250% 100%`,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
            animation: disabled ? "none" : "stc-shine 2.4s linear infinite",
          }}
        >
          {label}
        </div>

        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center pr-4 pl-16 text-sm font-semibold whitespace-nowrap"
          style={{ color: t.red, opacity: state === "error" ? 1 : 0, transition: "opacity .2s" }}
        >
          {state === "error" ? error : ""}
        </div>

        <div
          aria-live="polite"
          className="absolute inset-0 flex items-center justify-center gap-2 text-base font-semibold text-white"
          style={{
            opacity: state === "done" ? 1 : 0,
            transform: state === "done" ? "none" : "scale(.9)",
            transition: `opacity .35s ${SPRING} .12s, transform .4s ${SPRING} .12s`,
          }}
        >
          {state === "done" && (
            <>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" style={{ strokeDasharray: 30, strokeDashoffset: 30, animation: `stc-draw .4s ${EASE} .25s forwards` }} />
              </svg>
              {doneLabel}
            </>
          )}
        </div>

        <div
          ref={knobRef}
          role="slider"
          tabIndex={off ? -1 : 0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          aria-disabled={off}
          onPointerDown={(e) => {
            if (off || state === "error") return
            measure()
            const st = s.current
            st.drag = true
            st.start = e.clientX
            st.base = st.x
            cancelAnimationFrame(st.raf)
            e.currentTarget.setPointerCapture(e.pointerId)
            buzz(8)
          }}
          onPointerMove={(e) => {
            const st = s.current
            if (!st.drag) return
            let nx = st.base + e.clientX - st.start
            if (nx > st.max) nx = st.max + (nx - st.max) * 0.15 // elástico no fim
            if (nx < 0) nx *= 0.2
            st.x = nx
            paint()
            const tick = Math.floor((Math.max(0, nx) / st.max) * 5)
            if (tick !== st.tick) {
              st.tick = tick
              buzz(4)
            }
          }}
          onPointerUp={() => {
            const st = s.current
            if (!st.drag) return
            st.drag = false
            if (st.x >= st.max * threshold) void confirm()
            else animateTo(0)
          }}
          onPointerCancel={() => {
            s.current.drag = false
            animateTo(0)
          }}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !off && state !== "error") {
              e.preventDefault()
              measure()
              void confirm()
            }
          }}
          className={cn(
            "absolute top-1 left-1 grid size-14 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
            off ? "cursor-default" : "cursor-grab"
          )}
          style={{
            background: state === "error" ? t.red : tint,
            boxShadow: `0 4px 14px color-mix(in srgb, ${tint} 40%, transparent)`,
            touchAction: "none",
            opacity: state === "done" ? 0 : 1,
            scale: state === "done" ? "0.5" : "1",
            transition: "opacity .3s, scale .3s, background-color .25s",
            ["--tw-ring-color" as string]: tint,
            ["--tw-ring-offset-color" as string]: t.card,
          }}
        >
          <span className="relative grid size-[26px] place-items-center" style={{ color: state === "error" ? "#fff" : knobInk }}>
            <span style={{ opacity: state === "loading" ? 0 : 1, transform: state === "loading" ? "scale(.4)" : "none", transition: `opacity .2s, transform .3s ${SPRING}` }}>
              {icon ?? (
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h13M13 6l6 6-6 6" />
                </svg>
              )}
            </span>
            {state === "loading" && (
              <svg className="absolute" width="26" height="26" viewBox="0 0 24 24" fill="none" style={{ animation: "stc-spin .8s linear infinite" }} aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".3" strokeWidth="2.6" />
                <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
            )}
          </span>
        </div>
      </div>
    </div>
  )
}
