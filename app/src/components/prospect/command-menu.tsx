import {
  EllipsisIcon,
  FolderIcon,
  HistoryIcon,
  PlusIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react"

import { ProfileAvatar, StageDot } from "@/components/prospect/bits"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { VIEWS, type View } from "@/lib/core"
import { useData } from "@/lib/data"
import type { Stage } from "@/lib/types"
import type { Workspace } from "@/lib/workspace"

// Ctrl+K: pular para um perfil, uma visão, um projeto ou uma ação sem tirar a mão do teclado.
export function CommandMenu({
  open,
  onOpenChange,
  ws,
  onOpenProfile,
  onNewProject,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  ws: Workspace
  onOpenProfile: (id: string) => void
  onNewProject: () => void
}) {
  const { data, projects, project, setProjectId, undo, canUndo } = useData()
  const run = (fn: () => void) => {
    onOpenChange(false)
    fn()
  }
  const go = (v: View) => run(() => ws.setView(v))
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Paleta de comandos"
      description="Busque um perfil, uma visão, um projeto ou uma ação."
    >
      <Command>
        <CommandInput
          autoFocus
          aria-label="Buscar perfil, visão ou ação"
          placeholder="Buscar perfil, visão ou ação…"
        />
        <CommandList>
          <CommandEmpty>Nada encontrado.</CommandEmpty>
          <CommandGroup heading="Ações">
            {canUndo && (
              <CommandItem onSelect={() => run(() => void undo())}>
                <Undo2Icon />
                Desfazer a última ação
                <CommandShortcut>Ctrl Z</CommandShortcut>
              </CommandItem>
            )}
            <CommandItem onSelect={() => run(onNewProject)}>
              <PlusIcon />
              Novo projeto
            </CommandItem>
            <CommandItem onSelect={() => go("atividade")}>
              <HistoryIcon />
              Ver atividade do projeto
            </CommandItem>
            <CommandItem onSelect={() => go("lixeira")}>
              <Trash2Icon />
              Abrir a lixeira
            </CommandItem>
            <CommandItem onSelect={() => go("mais")}>
              <EllipsisIcon />
              Mais: projetos, varredura e tema
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Visões">
            {VIEWS.map((v) => (
              <CommandItem
                key={v.id}
                value={`visão ${v.label}`}
                onSelect={() => go(v.id)}
              >
                {["aderentes", "especiais", "nao-vistos", "todos"].includes(
                  v.id
                ) ? (
                  <span className="size-2" />
                ) : (
                  <StageDot stage={v.id as Stage} />
                )}
                {v.label}
                <CommandShortcut>{ws.counts[v.id]}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
          {projects.filter((p) => !p.deleted_at && p.id !== project?.id)
            .length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Projetos">
                {projects
                  .filter((p) => !p.deleted_at && p.id !== project?.id)
                  .map((p) => (
                    <CommandItem
                      key={p.id}
                      value={`projeto ${p.name}`}
                      onSelect={() => run(() => setProjectId(p.id))}
                    >
                      <FolderIcon />
                      {p.name}
                    </CommandItem>
                  ))}
              </CommandGroup>
            </>
          )}
          <CommandSeparator />
          <CommandGroup heading="Perfis">
            {data.profiles
              .filter((p) => !p.deleted_at)
              .map((p) => (
                <CommandItem
                  key={p.id}
                  value={`${p.name} ${p.current} ${p.location} ${p.id}`}
                  onSelect={() => run(() => onOpenProfile(p.id))}
                >
                  <ProfileAvatar name={p.name} className="size-6" />
                  <span className="max-w-[60%] shrink-0 truncate">{p.name}</span>
                  <span className="ml-auto min-w-0 truncate text-xs text-muted-foreground">
                    {p.current}
                  </span>
                </CommandItem>
              ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

const SHORTCUTS: [string[], string][] = [
  [["j"], "Próximo perfil"],
  [["k"], "Perfil anterior"],
  [["s"], "Marcar ou tirar especial"],
  [["1", "–", "5"], "Mudar a etapa"],
  [["n"], "Escrever anotação"],
  [["#"], "Mandar para a lixeira"],
  [["x"], "Selecionar o perfil aberto"],
  [["Ctrl", "Z"], "Desfazer"],
  [["Ctrl", "K"], "Paleta de comandos"],
  [["/"], "Buscar"],
  [["d"], "Alternar tema claro e escuro"],
  [["?"], "Esta ajuda"],
]

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Atalhos de teclado</DialogTitle>
          <DialogDescription>
            Funcionam fora dos campos de texto.
          </DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col gap-2 text-sm">
          {SHORTCUTS.map(([keys, label]) => (
            <div key={label} className="flex items-center gap-3">
              <dt className="flex-1 text-muted-foreground">{label}</dt>
              <dd>
                <KbdGroup>
                  {keys.map((k) =>
                    k === "–" ? <span key={k}>–</span> : <Kbd key={k}>{k}</Kbd>
                  )}
                </KbdGroup>
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
