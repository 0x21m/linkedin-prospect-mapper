// Triagem rápida: um perfil "Novo" por vez. O gesto é a decisão (direita = Shortlist, esquerda = Descartar),
// sem popup; Desfazer devolve o cartão e a etapa. Carregado sob demanda para o motion não pesar no app.
import { useRef, useState } from "react"
import { ExternalLinkIcon, MapPinIcon, StarIcon } from "lucide-react"

import { ProfileAvatar, TierBadge } from "@/components/prospect/bits"
import { Button, buttonVariants } from "@/components/ui/button"
import { CardStack } from "@/components/ui/card-stack"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/components/ui/toast"
import { firstName } from "@/lib/core"
import { useData } from "@/lib/data"
import { useOps } from "@/lib/ops"
import type { Profile, Stage } from "@/lib/types"
import { cn } from "@/lib/utils"

const STAGE_OF = { right: "shortlist", left: "descartado" } as const

export default function QuickTriage({
  profiles,
  onClose,
}: {
  /** Perfis da visão atual ainda em "Novo"; a lista é congelada ao abrir. */
  profiles: Profile[]
  onClose: () => void
}) {
  const ops = useOps()
  const { markSeen } = useData()
  const [deck] = useState(profiles)
  const [tally, setTally] = useState({ shortlist: 0, descartado: 0 })
  // As gravações entram em fila: um Desfazer rápido nunca corre na frente da decisão que ele desfaz.
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const run = (job: () => Promise<unknown>) => {
    queue.current = queue.current.then(job, job)
  }

  const setStage = (p: Profile, from: Stage, to: Stage) =>
    run(() => ops.setStage([{ ...p, stage: from }], to, { silent: true }))

  const close = () => {
    onClose()
    const { shortlist, descartado } = tally
    if (shortlist + descartado)
      toast.add({
        title: "Triagem rápida concluída",
        description: `${shortlist} na Shortlist, ${descartado} ${descartado === 1 ? "descartado" : "descartados"}.`,
        timeout: 4000,
      })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent
        showCloseButton={false}
        className="pt-safe pb-safe top-0 left-0 flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-2"
      >
        <header className="flex items-center gap-2 px-4 pt-3 pb-2">
          <div className="flex min-w-0 flex-1 flex-col">
            <DialogTitle className="text-base font-semibold">
              Triagem rápida
            </DialogTitle>
            <DialogDescription className="text-xs">
              Arraste para a direita para Shortlist, para a esquerda para
              descartar.
            </DialogDescription>
          </div>
          <Button variant="ghost" className="h-11 px-3" onClick={close}>
            Concluir
          </Button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col justify-center overflow-hidden px-4 pb-4">
          <CardStack
            items={deck}
            getKey={(p) => p.id}
            getLabel={(p) => firstName(p.name)}
            label="Perfis para triagem"
            labels={{ left: "Descartar", right: "Shortlist" }}
            outcomes={{ left: "foi para Descartado", right: "foi para a Shortlist" }}
            onDecide={(p, d) => {
              markSeen(p)
              setStage(p, p.stage, STAGE_OF[d])
              setTally((t) => ({ ...t, [STAGE_OF[d]]: t[STAGE_OF[d]] + 1 }))
            }}
            onUndo={(p, d) => {
              setStage(p, STAGE_OF[d], p.stage)
              setTally((t) => ({ ...t, [STAGE_OF[d]]: t[STAGE_OF[d]] - 1 }))
            }}
            renderCard={(p) => <TriageCard p={p} />}
            renderEmpty={() => (
              <>
                <p className="font-medium">Todos os novos revisados</p>
                <p className="text-sm text-muted-foreground">
                  {tally.shortlist} na Shortlist, {tally.descartado}{" "}
                  {tally.descartado === 1 ? "descartado" : "descartados"}.
                </p>
                <Button className="mt-2 h-11 px-5" onClick={close}>
                  Concluir
                </Button>
              </>
            )}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function TriageCard({ p }: { p: Profile }) {
  return (
    <div className="flex h-full flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <ProfileAvatar name={p.name} className="size-14 text-base" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="flex items-center gap-1.5 text-lg leading-tight font-semibold">
            <span className="line-clamp-2 break-words">{p.name}</span>
            {(p.star || p.ai_star) && (
              <StarIcon
                className="size-4 shrink-0 fill-primary text-primary"
                aria-label="Especial"
              />
            )}
          </p>
          <TierBadge tier={p.tier} long />
        </div>
      </div>
      <p className="line-clamp-3 text-sm text-foreground/80">
        {p.current || p.headline || "Sem cargo informado"}
      </p>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <MapPinIcon className="size-3.5 shrink-0" />
        <span className="truncate">{p.location || "Local não informado"}</span>
      </p>
      {p.why && (
        <p className="line-clamp-5 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
          {p.why}
        </p>
      )}
      {p.url && (
        <a
          className={cn(
            buttonVariants({ variant: "outline" }),
            "mt-auto h-11 self-start"
          )}
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Ver no LinkedIn
          <ExternalLinkIcon data-icon="inline-end" />
        </a>
      )}
    </div>
  )
}
