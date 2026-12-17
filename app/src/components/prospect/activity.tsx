import { format, formatDistanceToNow, isToday, isYesterday } from "date-fns"
import { ptBR } from "date-fns/locale"
import { HistoryIcon, Undo2Icon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { describeChange, undoable } from "@/lib/core"
import { useData } from "@/lib/data"
import type { ActivityEvent } from "@/lib/types"

const dayLabel = (iso: string) => {
  const d = new Date(iso)
  return isToday(d)
    ? "Hoje"
    : isYesterday(d)
      ? "Ontem"
      : format(d, "d 'de' MMMM", { locale: ptBR })
}

// Linha do tempo. No perfil mostra o detalhe de cada mudança; no projeto, o resumo de cada ação.
export function ActivityFeed({
  profileId,
  onOpenProfile,
}: {
  profileId?: string
  onOpenProfile?: (id: string) => void
}) {
  const { data, undo, liveIds } = useData()
  const events = profileId
    ? data.events.filter((e) => e.profile_ids.includes(profileId))
    : data.events
  const names = new Map(data.profiles.map((p) => [p.id, p.name]))

  if (!events.length) {
    return (
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <HistoryIcon />
          </EmptyMedia>
          <EmptyTitle>Sem atividade ainda</EmptyTitle>
          <EmptyDescription>
            Etapas, especiais, anotações e lixeira aparecem aqui, com quem e
            quando.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  const groups: { day: string; items: ActivityEvent[] }[] = []
  for (const e of events) {
    const day = dayLabel(e.at)
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] })
    groups.at(-1)!.items.push(e)
  }

  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <section key={g.day} className="flex flex-col gap-1">
          <h3 className="px-1 pb-1 text-[11px] font-medium text-muted-foreground uppercase">
            {g.day}
          </h3>
          <ol className="flex flex-col">
            {g.items.map((e) => {
              const details = profileId
                ? e.changes
                    .filter((c) => c.id === profileId || c.table === "notes")
                    .map(describeChange)
                : []
              const one =
                !profileId && e.profile_ids.length === 1
                  ? e.profile_ids[0]
                  : null
              return (
                <li
                  key={e.id}
                  className="group/ev flex items-start gap-3 rounded-md px-1 py-2"
                >
                  <span
                    className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground/40"
                    aria-hidden
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p
                      className={
                        e.undone
                          ? "text-sm text-muted-foreground line-through"
                          : "text-sm"
                      }
                    >
                      {details.length ? details.join(" · ") : e.label}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <time
                        dateTime={e.at}
                        title={format(new Date(e.at), "dd/MM/yyyy HH:mm")}
                      >
                        {formatDistanceToNow(new Date(e.at), {
                          addSuffix: true,
                          locale: ptBR,
                        })}
                      </time>
                      {one && names.has(one) && onOpenProfile && (
                        <button
                          type="button"
                          className="underline-offset-2 hover:underline"
                          onClick={() => onOpenProfile(one)}
                        >
                          {names.get(one)}
                        </button>
                      )}
                      {e.undone && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1.5 text-[10px]"
                        >
                          Desfeito
                        </Badge>
                      )}
                    </p>
                  </div>
                  {!e.undone && undoable(e.changes, liveIds) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0 text-muted-foreground"
                      onClick={() => void undo(e.id)}
                    >
                      <Undo2Icon data-icon="inline-start" />
                      Desfazer
                    </Button>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
