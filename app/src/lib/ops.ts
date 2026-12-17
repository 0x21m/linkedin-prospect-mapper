// Ações de alto nível da interface. Todas passam por act(): gravam, entram no histórico e mostram Desfazer.
// As que mudam dados pedem confirmação antes; cada uma devolve true se foi feita.
import { useMemo } from "react"

import { toast } from "@/components/ui/toast"
import type { Confirm } from "@/lib/confirm"
import { useConfirm } from "@/lib/confirm"
import {
  firstName,
  now,
  planInsert,
  planUpdate,
  stageOf,
  TRASH_DAYS,
  uid,
} from "@/lib/core"
import { useData } from "@/lib/data"
import type { Change, Note, Profile, Project, Stage } from "@/lib/types"

type Act = (
  label: string,
  changes: (Change | null)[],
  opts?: { projectId?: string; silent?: boolean }
) => Promise<void>

const plural = (n: number, one: string, many: string) =>
  n === 1 ? one : many.replace("#", String(n))
const UNDO_HINT = `Dá para restaurar pela lixeira por ${TRASH_DAYS} dias.`

export function makeOps(act: Act, confirm: Confirm) {
  // Pergunta, e só grava se a pessoa confirmar.
  const ask =
    <A extends unknown[]>(
      question: (...a: A) => Parameters<Confirm>[0] | null,
      run: (...a: NoInfer<A>) => Promise<void>
    ) =>
    async (...a: A) => {
      const q = question(...a)
      if (q && !(await confirm(q))) return false
      await run(...a)
      return true
    }

  return {
    // silent: sem pergunta e sem aviso (a Triagem rápida decide no gesto e tem o próprio Desfazer).
    setStage: ask(
      (ps: Profile[], stage: Stage, opts?: { silent?: boolean }) => {
        if (opts?.silent) return null
        const who =
          ps.length === 1 ? firstName(ps[0].name) : `${ps.length} perfis`
        return stage === "descartado"
          ? {
              title: `Descartar ${who}?`,
              description: "Sai da triagem e vai para Descartado. Dá para desfazer.",
              confirmLabel: "Descartar",
            }
          : {
              title: `Mover ${who} para ${stageOf(stage).label}?`,
              confirmLabel: "Mover",
            }
      },
      (ps, stage, opts?) =>
        act(
          ps.length === 1
            ? `${firstName(ps[0].name)} → ${stageOf(stage).label}`
            : `${ps.length} perfis → ${stageOf(stage).label}`,
          ps.map((p) => planUpdate("profiles", p, { stage })),
          opts
        )
    ),
    // Estrela de um perfil é um toque leve, sem pergunta; em lote, pergunta.
    setStar: ask(
      (ps: Profile[], star: boolean) =>
        ps.length > 1
          ? {
              title: star
                ? `Marcar ${ps.length} perfis como especiais?`
                : `Tirar ${ps.length} perfis dos especiais?`,
              confirmLabel: star ? "Marcar" : "Tirar",
            }
          : null,
      (ps, star) =>
        act(
          ps.length === 1
            ? `${firstName(ps[0].name)}: ${star ? "especial" : "fora dos especiais"}`
            : `${ps.length} perfis ${star ? "marcados como especiais" : "tirados dos especiais"}`,
          ps.map((p) => planUpdate("profiles", p, { star }))
        )
    ),
    trash: ask(
      (ps: Profile[]) => ({
        title: plural(
          ps.length,
          `Mandar ${ps[0]?.name} para a lixeira?`,
          "Mandar # perfis para a lixeira?"
        ),
        description: UNDO_HINT,
        confirmLabel: "Mandar para a lixeira",
        destructive: true,
      }),
      (ps) =>
        act(
          plural(
            ps.length,
            `${ps[0]?.name} foi para a lixeira`,
            "# perfis foram para a lixeira"
          ),
          ps.map((p) => planUpdate("profiles", p, { deleted_at: now() }))
        )
    ),
    restore: ask(
      (ps: Profile[]) => ({
        title: plural(
          ps.length,
          `Restaurar ${ps[0]?.name}?`,
          "Restaurar # perfis?"
        ),
        description: "Volta para as listas com a etapa e as anotações de antes.",
        confirmLabel: "Restaurar",
      }),
      (ps) =>
        act(
          plural(
            ps.length,
            `${ps[0]?.name} voltou da lixeira`,
            "# perfis voltaram da lixeira"
          ),
          ps.map((p) => planUpdate("profiles", p, { deleted_at: null }))
        )
    ),
    addNote: (p: Profile, text: string) => {
      const at = now()
      const note: Note = {
        id: uid(),
        project_id: p.project_id,
        profile_id: p.id,
        text,
        created_at: at,
        updated_at: at,
        deleted_at: null,
      }
      return act(`Anotação salva em ${firstName(p.name)}`, [
        planInsert("notes", note),
      ])
    },
    editNote: (n: Note, text: string) =>
      act("Anotação editada", [planUpdate("notes", n, { text })]),
    trashNote: ask(
      (_n: Note) => ({
        title: "Mandar esta anotação para a lixeira?",
        description: UNDO_HINT,
        confirmLabel: "Mandar para a lixeira",
        destructive: true,
      }),
      (n) =>
        act("Anotação foi para a lixeira", [
          planUpdate("notes", n, { deleted_at: now() }),
        ])
    ),
    restoreNote: ask(
      (_n: Note) => ({ title: "Restaurar esta anotação?", confirmLabel: "Restaurar" }),
      (n) =>
        act("Anotação restaurada", [
          planUpdate("notes", n, { deleted_at: null }),
        ])
    ),
    renameProject: (p: Project, name: string) =>
      act(
        `Projeto renomeado para “${name}”`,
        [planUpdate("projects", p, { name })],
        { projectId: p.id }
      ),
    archiveProject: ask(
      (p: Project, archived: boolean) =>
        archived
          ? {
              title: `Arquivar “${p.name}”?`,
              description:
                "Sai da lista de projetos ativos e fica em Arquivados. Nada é apagado.",
              confirmLabel: "Arquivar",
            }
          : { title: `Reativar “${p.name}”?`, confirmLabel: "Reativar" },
      (p, archived) =>
        act(
          archived ? `“${p.name}” arquivado` : `“${p.name}” reativado`,
          [planUpdate("projects", p, { archived_at: archived ? now() : null })],
          { projectId: p.id }
        )
    ),
    trashProject: ask(
      (p: Project) => ({
        title: `Mandar “${p.name}” para a lixeira?`,
        description: `O projeto e os ${p.profile_count} perfis dele saem da lista. ${UNDO_HINT}`,
        confirmLabel: "Mandar para a lixeira",
        destructive: true,
      }),
      (p) =>
        act(
          `Projeto “${p.name}” foi para a lixeira`,
          [planUpdate("projects", p, { deleted_at: now() })],
          { projectId: p.id }
        )
    ),
    restoreProject: ask(
      (p: Project) => ({
        title: `Restaurar “${p.name}”?`,
        confirmLabel: "Restaurar",
      }),
      (p) =>
        act(
          `Projeto “${p.name}” restaurado`,
          [planUpdate("projects", p, { deleted_at: null })],
          { projectId: p.id }
        )
    ),
  }
}

export function useOps() {
  const { act } = useData()
  const confirm = useConfirm()
  return useMemo(() => makeOps(act, confirm), [act, confirm])
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

// Dentro do artefato do Claude a gaveta do sistema e os links linkedin:// são bloqueados.
export const inArtifact = () => "claude" in window

// Gaveta de compartilhar do sistema (WhatsApp, e-mail, Notas) quando existe; senão copia e avisa.
export async function share(title: string, text: string) {
  if (navigator.share && !inArtifact()) {
    try {
      await navigator.share({ title, text })
      return
    } catch (e) {
      if ((e as Error).name === "AbortError") return // fechou a gaveta
    }
  }
  toast.add(
    (await copyText(text))
      ? {
          title: `${title}: copiado`,
          description: "Cole numa mensagem, e-mail ou planilha.",
          timeout: 3000,
        }
      : {
          type: "error",
          title: "Não consegui copiar",
          description: "Este navegador bloqueou a área de transferência.",
        }
  )
}
