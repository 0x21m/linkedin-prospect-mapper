// Moldura do celular: Dock embaixo com as cinco seções e o título das telas que não são lista.
import { useLayoutEffect, useRef, type ReactNode } from "react"
import {
  EllipsisIcon,
  FunnelIcon,
  HistoryIcon,
  LayersIcon,
  SearchIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { useData } from "@/lib/data"
import { tabOf, type Tab } from "@/lib/route"
import type { View } from "@/lib/core"
import { cn } from "@/lib/utils"
import type { Workspace } from "@/lib/workspace"

// Cada aba volta para o último chip usado nela (vale enquanto o app está aberto).
const lastView: Record<"triagem" | "funil", View> = {
  triagem: "aderentes",
  funil: "shortlist",
}

// Rolagem de cada tela, só em memória: trocar de aba (ou abrir um perfil) e voltar devolve a lista no mesmo lugar.
const scrollPos = new Map<View, number>()

// Toda tela rolável usa .scroll-contain; os chips ficam fora da caixa.
const scrollerIn = (box: HTMLElement | null) =>
  box?.querySelector<HTMLElement>(".scroll-contain")

// view null quando a tela não está à vista (perfil aberto).
export function useScrollMemory(view: View | null) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = ref.current
    if (!view || !box) return
    const el = scrollerIn(box)
    if (el) el.scrollTop = scrollPos.get(view) ?? 0
    const save = (e: Event) => {
      const t = e.target as HTMLElement
      if (t === scrollerIn(box)) scrollPos.set(view, t.scrollTop)
    }
    box.addEventListener("scroll", save, true)
    return () => box.removeEventListener("scroll", save, true)
  }, [view])
  const toTop = () =>
    scrollerIn(ref.current)?.scrollTo({
      top: 0,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    })
  return { ref, toTop }
}

export function Dock({
  ws,
  onSearch,
  onTop,
}: {
  ws: Workspace
  onSearch: () => void
  onTop: () => void
}) {
  const { data } = useData()
  const tab = tabOf(ws.view)
  if (tab === "triagem" || tab === "funil") lastView[tab] = ws.view
  // Com perfil aberto, trocar de aba substitui o #perfil no histórico: o voltar do sistema não reabre o perfil em outra aba.
  const to = (v: View) =>
    ws.selected ? ws.back({ view: v, profileId: null }) : ws.setView(v)
  // Tocar na aba ativa (padrão iPhone): fecha o perfil, sobe da Lixeira para Mais, ou rola até o topo.
  const retap = () =>
    ws.selected
      ? ws.closeProfile()
      : ws.view === "lixeira"
        ? ws.back({ view: "mais", profileId: null })
        : onTop()
  // Selo da Triagem: aderentes que você ainda não abriu, a fila que pede atenção.
  const unseen = data.profiles.filter(
    (p) =>
      !p.deleted_at && p.tier && p.stage === "novo" && !p.seen_at
  ).length

  const items: {
    id: Tab | "buscar"
    label: string
    icon: ReactNode
    go: () => void
    badge?: number
  }[] = [
    {
      id: "triagem",
      label: "Triagem",
      icon: <LayersIcon />,
      go: () => to(lastView.triagem),
      badge: unseen,
    },
    {
      id: "funil",
      label: "Funil",
      icon: <FunnelIcon />,
      go: () => to(lastView.funil),
    },
    { id: "buscar", label: "Buscar", icon: <SearchIcon />, go: onSearch },
    {
      id: "atividade",
      label: "Atividade",
      icon: <HistoryIcon />,
      go: () => to("atividade"),
    },
    {
      id: "mais",
      label: "Mais",
      icon: <EllipsisIcon />,
      go: () => to("mais"),
    },
  ]

  return (
    <nav
      aria-label="Seções"
      className="mx-3 mt-1 mb-[max(1rem,env(safe-area-inset-bottom,0px))] grid shrink-0 grid-cols-5 gap-0.5 rounded-2xl border bg-background/85 p-1 shadow-lg/5 backdrop-blur-md"
    >
      {items.map((it) => {
        const active = it.id === tab
        return (
          <Button
            key={it.id}
            variant="ghost"
            aria-current={active ? "page" : undefined}
            aria-label={
              it.badge ? `${it.label}, ${it.badge} não vistos` : undefined
            }
            onClick={active ? retap : it.go}
            className={cn(
              "relative h-14 flex-col gap-0.5 rounded-xl px-0 text-[11px] font-medium text-muted-foreground transition-transform duration-150 ease-out active:scale-[0.97] [&_svg:not([class*='size-'])]:size-5",
              active && "bg-muted text-foreground hover:bg-muted"
            )}
          >
            {it.icon}
            {it.label}
            {!!it.badge && (
              <span
                aria-hidden
                className="absolute top-1.5 left-1/2 ml-1.5 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground tabular-nums"
              >
                {it.badge > 99 ? "99+" : it.badge}
              </span>
            )}
          </Button>
        )
      })}
    </nav>
  )
}

export const ScreenTitle = ({ children }: { children: ReactNode }) => (
  <h1 className="shrink-0 px-4 pt-1 pb-3 text-2xl font-semibold tracking-tight">
    {children}
  </h1>
)
