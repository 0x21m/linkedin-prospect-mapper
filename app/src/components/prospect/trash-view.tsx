import { formatDistanceToNow } from "date-fns"
import { ptBR } from "date-fns/locale"
import {
  FolderIcon,
  MessageSquareTextIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react"

import { ProfileAvatar } from "@/components/prospect/bits"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { useConfirm, type ConfirmOptions } from "@/lib/confirm"
import { TRASH_DAYS } from "@/lib/core"
import { useData } from "@/lib/data"
import { useOps } from "@/lib/ops"
import type { Project } from "@/lib/types"

const left = (deletedAt: string) =>
  `some ${formatDistanceToNow(new Date(Date.parse(deletedAt) + TRASH_DAYS * 864e5), { addSuffix: true, locale: ptBR })}`

// Lixeira: tudo aqui volta com Restaurar. Só "Excluir para sempre" e "Esvaziar" não têm volta, por isso pedem confirmação.
export function TrashView({ onOpen }: { onOpen: (id: string) => void }) {
  const { data, projects, purge, purgeProject } = useData()
  const ops = useOps()
  const confirm = useConfirm()
  // Sem volta: no celular pede deslizar até o fim.
  const ask = async ({
    run,
    ...q
  }: Omit<ConfirmOptions, "swipe" | "destructive"> & { run: () => unknown }) => {
    if (await confirm({ ...q, swipe: true, destructive: true })) await run()
  }

  const profiles = data.profiles
    .filter((p) => p.deleted_at)
    .sort((a, b) => b.deleted_at!.localeCompare(a.deleted_at!))
  const names = new Map(data.profiles.map((p) => [p.id, p.name]))
  const notes = data.notes.filter(
    (n) =>
      n.deleted_at &&
      !data.profiles.find((p) => p.id === n.profile_id)?.deleted_at
  )
  const trashedProjects = projects.filter((p) => p.deleted_at)
  const total = profiles.length + notes.length

  if (!total && !trashedProjects.length) {
    return (
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Trash2Icon />
          </EmptyMedia>
          <EmptyTitle>Lixeira vazia</EmptyTitle>
          <EmptyDescription>
            O que você manda para a lixeira fica aqui por {TRASH_DAYS} dias e
            pode ser restaurado.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  const askPurgeProject = (p: Project) =>
    void ask({
      title: `Excluir “${p.name}” para sempre?`,
      description: `O projeto, os ${p.profile_count} perfis e todas as anotações dele somem de todos os aparelhos. Não dá para desfazer.`,
      confirmLabel: "Excluir projeto",
      run: () => purgeProject(p),
    })

  return (
    <div className="scroll-contain min-h-0 flex-1 overflow-y-auto">
      <div className="flex flex-col gap-6 p-3 pt-0 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
        {total > 0 && (
          <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3 text-sm">
            <p className="flex-1 text-muted-foreground">
              Itens com mais de {TRASH_DAYS} dias são apagados sozinhos.
            </p>
            <Button
              variant="destructive"
              size="sm"
              onClick={() =>
                void ask({
                  title: "Esvaziar a lixeira?",
                  description: `${total} ${total === 1 ? "item será excluído" : "itens serão excluídos"} para sempre, com as anotações dos perfis. Não dá para desfazer.`,
                  confirmLabel: "Esvaziar lixeira",
                  run: () =>
                    purge(`Lixeira esvaziada (${total})`, [
                      ...profiles.map((p) => ({
                        table: "profiles" as const,
                        id: p.id,
                      })),
                      ...notes.map((n) => ({
                        table: "notes" as const,
                        id: n.id,
                      })),
                    ]),
                })
              }
            >
              Esvaziar
            </Button>
          </div>
        )}

        {profiles.length > 0 && (
          <section className="flex flex-col gap-1">
            <h3 className="px-1 pb-1 text-[11px] font-medium text-muted-foreground uppercase">
              Perfis ({profiles.length})
            </h3>
            {profiles.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 rounded-md p-2 hover:bg-muted/50"
              >
                <ProfileAvatar name={p.name} className="size-9 opacity-70" />
                <button
                  type="button"
                  className="flex min-w-0 flex-1 flex-col text-left"
                  onClick={() => onOpen(p.id)}
                >
                  <span className="truncate text-sm font-medium">{p.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {left(p.deleted_at!)}
                  </span>
                </button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void ops.restore([p])}
                >
                  <Undo2Icon data-icon="inline-start" />
                  Restaurar
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Excluir ${p.name} para sempre`}
                  onClick={() =>
                    void ask({
                      title: `Excluir ${p.name} para sempre?`,
                      description:
                        "O perfil e as anotações dele somem de todos os aparelhos. Não dá para desfazer.",
                      confirmLabel: "Excluir para sempre",
                      run: () =>
                        purge(`Perfil de ${p.name} excluído para sempre`, [
                          { table: "profiles", id: p.id },
                        ]),
                    })
                  }
                >
                  <Trash2Icon />
                </Button>
              </div>
            ))}
          </section>
        )}

        {notes.length > 0 && (
          <section className="flex flex-col gap-1">
            <h3 className="px-1 pb-1 text-[11px] font-medium text-muted-foreground uppercase">
              Anotações ({notes.length})
            </h3>
            {notes.map((n) => (
              <div
                key={n.id}
                className="flex items-start gap-3 rounded-md p-2 hover:bg-muted/50"
              >
                <MessageSquareTextIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <button
                  type="button"
                  className="flex min-w-0 flex-1 flex-col gap-0.5 text-left"
                  onClick={() => onOpen(n.profile_id)}
                >
                  <span className="line-clamp-2 text-sm">{n.text}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {names.get(n.profile_id) ?? "Perfil"} ·{" "}
                    {left(n.deleted_at!)}
                  </span>
                </button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void ops.restoreNote(n)}
                >
                  <Undo2Icon data-icon="inline-start" />
                  Restaurar
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Excluir anotação para sempre"
                  onClick={() =>
                    void ask({
                      title: "Excluir esta anotação para sempre?",
                      description:
                        "Ela some de todos os aparelhos. Não dá para desfazer.",
                      confirmLabel: "Excluir para sempre",
                      run: () =>
                        purge("Anotação excluída para sempre", [
                          { table: "notes", id: n.id },
                        ]),
                    })
                  }
                >
                  <Trash2Icon />
                </Button>
              </div>
            ))}
          </section>
        )}

        {trashedProjects.length > 0 && (
          <section className="flex flex-col gap-1">
            <h3 className="px-1 pb-1 text-[11px] font-medium text-muted-foreground uppercase">
              Projetos ({trashedProjects.length})
            </h3>
            {trashedProjects.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 rounded-md p-2 hover:bg-muted/50"
              >
                <FolderIcon className="size-4 shrink-0 text-muted-foreground" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{p.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {p.profile_count} perfis · {left(p.deleted_at!)}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void ops.restoreProject(p)}
                >
                  <Undo2Icon data-icon="inline-start" />
                  Restaurar
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Excluir ${p.name} para sempre`}
                  onClick={() => askPurgeProject(p)}
                >
                  <Trash2Icon />
                </Button>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
