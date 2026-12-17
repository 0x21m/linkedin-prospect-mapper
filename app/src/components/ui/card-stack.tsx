// Origem: 21st.dev "Card Stack" (@kuratlielia, id 35044). Adaptado: textos em português, estilos com os
// tokens do projeto (o original trazia um CSS module e tokens de movimento que não vinham no pacote).
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import type {
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react"
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react"
import type { MotionValue } from "motion/react"
import { CheckIcon, RotateCcwIcon, XIcon } from "lucide-react"
import { cn } from "cn"

export type CardDecision = "left" | "right"

/**
 * Baralho revisado um cartão por vez: arrastar ou jogar o cartão de cima para um lado, ou usar os botões e as setas.
 * Para triagem um a um. Para comparar itens lado a lado, use a lista.
 */
export interface CardStackProps<T> {
  items: T[]
  getKey: (item: T) => string
  /** Nome curto do cartão, usado no rótulo acessível e nos anúncios, como "Emilly". */
  getLabel: (item: T) => string
  renderCard: (item: T) => ReactNode
  onDecide?: (item: T, decision: CardDecision) => void
  onUndo?: (item: T, decision: CardDecision) => void
  /** Nome da ação de cada lado, nos botões e nos selos que aparecem ao arrastar. */
  labels?: { left: string; right: string }
  /** Particípio de cada ação para os anúncios, como "descartada" e "na Shortlist". */
  outcomes?: { left: string; right: string }
  /** Nome acessível do baralho. */
  label?: string
  /** Aparece quando todos os cartões foram decididos. */
  renderEmpty?: () => ReactNode
  className?: string
}

type Point = { x: number; y: number }
type Exit = Point & { tilt: number }
type Return = Exit & { delay: number }

const motionTokens = {
  spring: {
    smooth: { type: "spring", visualDuration: 0.4, bounce: 0 },
    morph: { type: "spring", visualDuration: 0.35, bounce: 0.15 },
    snappy: { type: "spring", visualDuration: 0.2, bounce: 0 },
  },
  duration: { instant: 0.12, fast: 0.16, standard: 0.24 },
  ease: {
    standard: [0.22, 1, 0.36, 1],
    enter: [0.16, 1, 0.3, 1],
  },
  blur: { soft: 4 },
} as const

/** Cartões desenhados. O último espera invisível um degrau atrás e aparece ao subir. */
const VISIBLE = 4
/** Quanto cada cartão de trás aparece embaixo do da frente, e quanto é menor. */
const PEEK = 12
const SHRINK = 0.05
/** Quanto os de trás sobem enquanto o de cima é arrastado, em degraus. */
const LIFT = 0.4
const LIFT_DISTANCE = 160
/** Graus de giro por pixel de deslocamento horizontal. */
const ROTATE = 0.065
/** Soltar mais rápido que isso (px/s) joga o cartão mesmo com pouco deslocamento. */
const FLICK = 500

/** Mover na vertical não decide nada: passado um trecho livre, resiste como elástico. */
const FREE_Y = 48
const STRETCH_Y = 140

const noop = () => () => {}
const resistY = (raw: number) => {
  const distance = Math.abs(raw)
  return distance <= FREE_Y
    ? raw
    : Math.sign(raw) *
        (FREE_Y +
          (1 - 1 / (((distance - FREE_Y) * 0.55) / STRETCH_Y + 1)) * STRETCH_Y)
}
const unresistY = (shown: number) => {
  const distance = Math.abs(shown)
  if (distance <= FREE_Y) return shown
  const stretch = Math.min(distance - FREE_Y, STRETCH_Y - 1)
  return (
    Math.sign(shown) *
    (FREE_Y + ((1 / (1 - stretch / STRETCH_Y) - 1) * STRETCH_Y) / 0.55)
  )
}
const clampUnit = (value: number) => Math.min(1, Math.max(0, value))
const throwSpring = { type: "spring", visualDuration: 0.5, bounce: 0 } as const
const fadeOut = {
  duration: 0.22,
  delay: 0.12,
  ease: [...motionTokens.ease.standard],
} as const
const reducedFade = { duration: 0.15, ease: "linear" } as const

function velocityOf(
  samples: { t: number; x: number; y: number }[],
  now: number
): Point {
  const recent = samples.filter((sample) => now - sample.t <= 80)
  const first = recent[0],
    last = recent[recent.length - 1]
  if (!first || !last || first === last || now - last.t > 60)
    return { x: 0, y: 0 }
  const seconds = (last.t - first.t) / 1000
  return { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds }
}

interface CardProps {
  id: string
  depth: number
  decision: CardDecision | null
  returnFrom?: Return
  interactive: boolean
  zIndex: number
  label: string
  labels: { left: string; right: string }
  lift: MotionValue<number>
  reduced: boolean
  fling: (id: string) => Point | undefined
  onRelease: (
    id: string,
    offset: Point,
    velocity: Point,
    width: number
  ) => boolean
  onThrown: (id: string, exit: Exit) => void
  onGone: (id: string) => void
  children: ReactNode
}

function StackCard({
  id,
  depth,
  decision,
  returnFrom,
  interactive,
  zIndex,
  label,
  labels,
  lift,
  reduced,
  fling,
  onRelease,
  onThrown,
  onGone,
  children,
}: CardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  // Um cartão trazido de volta pelo Desfazer começa de onde saiu da tela; com movimento reduzido, só reaparece no lugar.
  const travel = returnFrom && !reduced ? returnFrom : undefined
  const x = useMotionValue(travel?.x ?? 0)
  const y = useMotionValue(travel?.y ?? 0)
  const tilt = useMotionValue(travel?.tilt ?? 1)
  const opacity = useMotionValue(returnFrom ? 0 : 1)
  const rotate = useTransform(
    [x, tilt],
    ([offset, sign]: number[]) => offset * ROTATE * sign
  )
  // A profundidade vai de mola até o lugar; enquanto o de cima sai, os de trás já começam a subir.
  const depthTarget = useTransform(
    lift,
    (value) => depth - (depth > 0 ? value * LIFT : 0)
  )
  const depthSpring = useSpring(depthTarget, motionTokens.spring.smooth)
  const shown = reduced ? depthTarget : depthSpring
  const scale = useTransform(shown, (value) => 1 - value * SHRINK)
  const lower = useTransform(shown, (value) => value * PEEK)
  const presence = useTransform(shown, [VISIBLE - 2, VISIBLE - 1], [1, 0])
  const shade = useTransform(shown, [0, 2], [0, 1])
  const keep = useTransform(x, [16, 96], [0, 1])
  const pass = useTransform(x, [-96, -16], [1, 0])
  const drag = useRef<{
    ox: number
    oy: number
    samples: { t: number; x: number; y: number }[]
  } | null>(null)
  const settled = useRef(!returnFrom)
  const wasDecided = useRef(false)
  // Um cartão voltando para casa não mexe no baralho: os de trás abrem espaço num movimento só.
  const homing = useRef(false)

  // O cartão de cima informa quanto já andou, para o baralho de trás reagir ao arrasto e ao arremesso.
  useEffect(() => {
    if (!interactive) return
    const update = () => {
      if (!homing.current)
        lift.set(clampUnit(Math.hypot(x.get(), y.get() * 0.5) / LIFT_DISTANCE))
    }
    const offX = x.on("change", update),
      offY = y.on("change", update)
    return () => {
      offX()
      offY()
    }
  }, [interactive, lift, x, y])

  useLayoutEffect(() => {
    if (decision) {
      // Uma tecla ou botão pode decidir no meio do arrasto; o arremesso assume a partir do dedo.
      drag.current = null
      homing.current = false
      cardRef.current?.removeAttribute("data-dragging")
      wasDecided.current = true
      const direction = decision === "right" ? 1 : -1
      const width = cardRef.current?.offsetWidth ?? 320
      const cx = x.get(),
        cy = y.get()
      // Botões e teclas jogam com um arremesso padrão; o arrasto mantém a velocidade do dedo.
      const velocity = fling(id) ?? { x: direction * 900, y: -120 }
      const speed = Math.hypot(velocity.x, velocity.y)
      let ux = velocity.x,
        uy = velocity.y
      if (speed < 200 || Math.sign(ux) !== direction) {
        ux = Math.abs(cx) > 8 ? cx : direction
        uy = Math.abs(cx) > 8 ? cy * 0.5 : -0.12
      }
      const length = Math.hypot(ux, uy) || 1
      ux /= length
      uy /= length
      if (Math.abs(ux) < 0.45) {
        ux = direction * 0.45
        uy = Math.sign(uy || -1) * Math.sqrt(1 - 0.45 * 0.45)
      }
      const reach = width * 1.6
      const exit = { x: cx + ux * reach, y: cy + uy * reach, tilt: tilt.get() }
      onThrown(id, exit)
      if (reduced) {
        animate(opacity, 0, { ...reducedFade, onComplete: () => onGone(id) })
        return
      }
      animate(x, exit.x, { ...throwSpring, velocity: velocity.x })
      animate(y, exit.y, { ...throwSpring, velocity: velocity.y })
      animate(opacity, 0, { ...fadeOut, onComplete: () => onGone(id) })
      return
    }
    // Desfazer: volta de onde saiu, pegando no ar um voo em andamento.
    if (!wasDecided.current && settled.current) return
    wasDecided.current = false
    settled.current = true
    const delay = returnFrom?.delay ?? 0
    if (reduced) {
      x.jump(0)
      y.jump(0)
      animate(opacity, 1, { ...reducedFade, delay })
      return
    }
    homing.current = true
    animate(x, 0, {
      ...motionTokens.spring.smooth,
      delay,
      onComplete: () => {
        homing.current = false
      },
    })
    animate(y, 0, { ...motionTokens.spring.smooth, delay })
    animate(opacity, 1, {
      duration: motionTokens.duration.fast,
      delay,
      ease: [...motionTokens.ease.enter],
    })
    // Só a decisão dispara este efeito; a posição de volta é lida uma vez nesse momento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decision])

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    if (!interactive || event.button !== 0 || !event.isPrimary) return
    if (
      event.target instanceof Element &&
      event.target.closest("button, a, input, select, textarea, [role='button']")
    )
      return
    x.stop()
    y.stop()
    homing.current = false
    // Pegar na metade de cima inclina o cartão para o lado da mão; na de baixo, para o outro.
    if (Math.abs(x.get()) < 2) {
      const rect = event.currentTarget.getBoundingClientRect()
      tilt.set(event.clientY < rect.top + rect.height / 2 ? 1 : -1)
    }
    drag.current = {
      ox: event.clientX - x.get(),
      oy: event.clientY - unresistY(y.get()),
      samples: [{ t: event.timeStamp, x: event.clientX, y: event.clientY }],
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.setAttribute("data-dragging", "")
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const state = drag.current
    if (!state || !interactive) return
    x.set(event.clientX - state.ox)
    y.set(resistY(event.clientY - state.oy))
    state.samples.push({ t: event.timeStamp, x: event.clientX, y: event.clientY })
    if (state.samples.length > 12) state.samples.shift()
  }
  function up(event: ReactPointerEvent<HTMLDivElement>) {
    const state = drag.current
    drag.current = null
    event.currentTarget.removeAttribute("data-dragging")
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
    if (!state || !interactive) return
    const velocity =
      event.type === "pointercancel"
        ? { x: 0, y: 0 }
        : velocityOf(state.samples, event.timeStamp)
    if (
      onRelease(
        id,
        { x: x.get(), y: y.get() },
        velocity,
        event.currentTarget.offsetWidth
      )
    )
      return
    // Abaixo do limite o cartão volta de mola, mantendo a velocidade de soltura para assentar sem parar seco.
    if (reduced) {
      x.jump(0)
      y.jump(0)
      return
    }
    animate(x, 0, { ...motionTokens.spring.morph, velocity: velocity.x })
    animate(y, 0, { ...motionTokens.spring.morph, velocity: velocity.y })
  }

  return (
    <motion.div
      className="absolute inset-x-0 top-0 bottom-9 origin-bottom"
      style={{ zIndex, scale, y: lower, opacity: presence }}
      aria-hidden={interactive ? undefined : true}
      inert={!interactive}
    >
      <motion.div
        ref={cardRef}
        className="relative h-full touch-none select-none data-top:cursor-grab data-dragging:cursor-grabbing"
        style={{ x, y, rotate, opacity }}
        data-top={interactive ? "" : undefined}
        role={interactive ? "group" : undefined}
        aria-label={interactive ? label : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <div className="relative h-full overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-lg/5">
          {children}
          <motion.span
            className="pointer-events-none absolute inset-0 bg-foreground/5"
            style={{ opacity: shade }}
            aria-hidden="true"
          />
        </div>
        <motion.span
          className="pointer-events-none absolute top-4 left-4 flex -rotate-6 items-center gap-1 rounded-full border-2 border-primary bg-background/90 px-3 py-1 text-sm font-semibold text-primary"
          style={{ opacity: keep }}
          aria-hidden="true"
        >
          <CheckIcon className="size-4" />
          {labels.right}
        </motion.span>
        <motion.span
          className="pointer-events-none absolute top-4 right-4 flex rotate-6 items-center gap-1 rounded-full border-2 border-destructive bg-background/90 px-3 py-1 text-sm font-semibold text-destructive"
          style={{ opacity: pass }}
          aria-hidden="true"
        >
          <XIcon className="size-4" />
          {labels.left}
        </motion.span>
      </motion.div>
    </motion.div>
  )
}

function Control({
  children,
  onClick,
  disabled,
  reduced,
  tone,
}: {
  children: ReactNode
  onClick: () => void
  disabled: boolean
  reduced: boolean
  tone?: "primary" | "quiet"
}) {
  // aria-disabled mantém o foco no botão quando o baralho acaba, em vez de jogá-lo para a página.
  return (
    <motion.button
      type="button"
      className={cn(
        "inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border bg-background px-3 text-base font-medium outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:opacity-50",
        tone === "primary" &&
          "border-transparent bg-primary text-primary-foreground",
        tone === "quiet" &&
          "flex-none border-transparent bg-transparent"
      )}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onClick()
      }}
      whileTap={{ scale: reduced || disabled ? 1 : 0.97 }}
      transition={motionTokens.spring.snappy}
    >
      {children}
    </motion.button>
  )
}

export function CardStack<T>({
  items,
  getKey,
  getLabel,
  renderCard,
  onDecide,
  onUndo,
  labels = { left: "Passar", right: "Manter" },
  outcomes,
  label = "Cartões",
  renderEmpty,
  className,
}: CardStackProps<T>) {
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false
  )
  const reduced = !!useReducedMotion() && hydrated
  const hintId = useId()
  const [position, setPosition] = useState(0)
  const [history, setHistory] = useState<
    { key: string; decision: CardDecision }[]
  >([])
  const [flying, setFlying] = useState<string[]>([])
  const [returning, setReturning] = useState<Record<string, Return>>({})
  const [message, setMessage] = useState("")
  const lift = useMotionValue(0)
  // Onde cada cartão saiu da tela, para o Desfazer trazê-lo de lá. Fica num ref: gravar a saída não pode
  // redesenhar o baralho no mesmo quadro em que o arremesso começa.
  const exits = useRef<Record<string, Exit>>({})
  const flings = useRef(new Map<string, Point>())
  const top = items[position]
  const remaining = Math.max(0, items.length - position)

  function decide(decision: CardDecision) {
    if (!top) return
    const key = getKey(top)
    lift.set(0)
    setPosition(position + 1)
    setHistory([...history, { key, decision }])
    setFlying((current) => [...current, key])
    setReturning({})
    const left = remaining - 1
    setMessage(
      `${getLabel(top)}${outcomes ? ` ${outcomes[decision]}` : `: ${labels[decision]}`}. ${left ? `Faltam ${left}.` : "Todos revisados."}`
    )
    onDecide?.(top, decision)
  }

  function undo() {
    const last = history[history.length - 1]
    const item = last && items.find((entry) => getKey(entry) === last.key)
    if (!last || !item) return
    const exit = exits.current[last.key]
    setPosition(position - 1)
    setHistory(history.slice(0, -1))
    setFlying((current) => current.filter((key) => key !== last.key))
    setReturning(exit ? { [last.key]: { ...exit, delay: 0 } } : {})
    setMessage(`${getLabel(item)} voltou para o baralho.`)
    onUndo?.(item, last.decision)
  }

  function release(key: string, offset: Point, velocity: Point, width: number) {
    const direction = Math.sign(offset.x)
    if (!direction || !top || getKey(top) !== key) return false
    const flick =
      Math.abs(velocity.x) > FLICK &&
      Math.sign(velocity.x) === direction &&
      Math.abs(offset.x) > 12
    const far =
      Math.abs(offset.x) > Math.min(width * 0.35, 140) &&
      !(Math.sign(velocity.x) === -direction && Math.abs(velocity.x) > 300)
    if (!flick && !far) return false
    flings.current.set(key, velocity)
    decide(direction > 0 ? "right" : "left")
    return true
  }

  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault()
      decide(event.key === "ArrowRight" ? "right" : "left")
    } else if (
      event.key === "Backspace" ||
      ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z")
    ) {
      event.preventDefault()
      undo()
    }
  }

  const decided = new Map(history.map((entry) => [entry.key, entry.decision]))
  const windowKeys = new Set(
    items.slice(position, position + VISIBLE).map(getKey)
  )
  const rendered = items.filter(
    (item) => windowKeys.has(getKey(item)) || flying.includes(getKey(item))
  )
  const empty = position >= items.length && flying.length === 0

  return (
    <div className={cn("flex w-full flex-col items-center gap-4", className)}>
      <div
        className="relative h-[min(30rem,56dvh)] w-full max-w-sm rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        role="group"
        aria-roledescription="baralho"
        aria-label={label}
        aria-describedby={hintId}
        tabIndex={0}
        onKeyDown={key}
      >
        {rendered.map((item) => {
          const id = getKey(item),
            index = items.indexOf(item),
            decision = decided.get(id) ?? null
          const depth = decision ? 0 : index - position
          return (
            <StackCard
              key={id}
              id={id}
              depth={depth}
              decision={decision}
              returnFrom={returning[id]}
              interactive={!decision && depth === 0}
              zIndex={decision ? 20 + flying.indexOf(id) : VISIBLE - depth}
              label={`${getLabel(item)}, ${index + 1} de ${items.length}`}
              labels={labels}
              lift={lift}
              reduced={reduced}
              fling={(cardKey) => {
                const velocity = flings.current.get(cardKey)
                flings.current.delete(cardKey)
                return velocity
              }}
              onRelease={release}
              onThrown={(cardKey, exit) => {
                exits.current[cardKey] = exit
              }}
              onGone={(cardKey) =>
                setFlying((current) =>
                  current.filter((entry) => entry !== cardKey)
                )
              }
            >
              {renderCard(item)}
            </StackCard>
          )
        })}
        <AnimatePresence initial={false}>
          {empty && (
            <motion.div
              key="empty"
              className="absolute inset-x-0 top-0 bottom-9 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed p-6 text-center"
              initial={
                reduced
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      y: 8,
                      filter: `blur(${motionTokens.blur.soft}px)`,
                    }
              }
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{
                opacity: 0,
                transition: { duration: motionTokens.duration.instant },
              }}
              transition={
                reduced
                  ? reducedFade
                  : {
                      duration: motionTokens.duration.standard,
                      ease: [...motionTokens.ease.enter],
                    }
              }
            >
              {renderEmpty ? (
                renderEmpty()
              ) : (
                <p className="font-medium">Todos revisados</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="flex w-full max-w-sm items-center gap-2">
        <Control
          onClick={() => decide("left")}
          disabled={!top}
          reduced={reduced}
        >
          <XIcon className="size-4 shrink-0" aria-hidden="true" />
          {labels.left}
        </Control>
        <Control
          onClick={undo}
          disabled={!history.length}
          reduced={reduced}
          tone="quiet"
        >
          <RotateCcwIcon className="size-4 shrink-0" aria-hidden="true" />
          Desfazer
        </Control>
        <Control
          onClick={() => decide("right")}
          disabled={!top}
          reduced={reduced}
          tone="primary"
        >
          <CheckIcon className="size-4 shrink-0" aria-hidden="true" />
          {labels.right}
        </Control>
      </div>
      <p id={hintId} className="sr-only">
        Arraste o cartão de cima, ou use as setas esquerda e direita para{" "}
        {labels.left.toLowerCase()} ou mandar para {labels.right}. Backspace
        desfaz a última decisão.
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {message}
      </p>
    </div>
  )
}

export default CardStack
