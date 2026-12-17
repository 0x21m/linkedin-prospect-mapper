import { useEffect, useRef, useState } from "react"
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  EllipsisIcon,
  FileSpreadsheetIcon,
  FileUpIcon,
  HistoryIcon,
  KeyboardIcon,
  MonitorIcon,
  MoonIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Share2Icon,
  SparklesIcon,
  StarIcon,
  SunIcon,
  Trash2Icon,
  UsersIcon,
  EyeOffIcon,
} from "lucide-react"

import { StageDot } from "@/components/prospect/bits"
import { RenameDialog } from "@/components/prospect/new-project-dialog"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "@/components/ui/toast"
import { toCsv, VIEWS, type View } from "@/lib/core"
import { useData } from "@/lib/data"
import { copyText, share, useOps } from "@/lib/ops"
import { FUNIL, tabOf, TRIAGEM } from "@/lib/route"
import type { Project, Stage } from "@/lib/types"
import { cn } from "@/lib/utils"
import type { Workspace } from "@/lib/workspace"

const VIEW_ICON: Partial<Record<View, React.ReactNode>> = {
  aderentes: <SparklesIcon />,
  especiais: <StarIcon />,
  "nao-vistos": <EyeOffIcon />,
  todos: <UsersIcon />,
}

const navItem = (active: boolean) =>
  cn(
    "h-9 w-full justify-start gap-2.5 px-3 font-normal",
    active
      ? "bg-accent text-accent-foreground hover:bg-accent"
      : "text-foreground/80 hover:bg-muted/60"
  )

/* ---------- Lista de projetos (barra lateral e gaveta do celular) ---------- */

export function ProjectList({
  onPick,
  onNew,
  large,
}: {
  onPick?: () => void
  onNew: () => void
  large?: boolean
}) {
  const { projects, project, setProjectId } = useData()
  const active = projects.filter((p) => !p.deleted_at && !p.archived_at)
  const archived = projects.filter((p) => !p.deleted_at && p.archived_at)
  const item = (p: Project) => (
    <Button
      key={p.id}
      variant="ghost"
      aria-current={p.id === project?.id ? "page" : undefined}
      className={cn(
        navItem(p.id === project?.id),
        "h-auto min-w-0 flex-col items-start gap-0.5 py-2",
        large && "py-3"
      )}
      onClick={() => {
        setProjectId(p.id)
        onPick?.()
      }}
    >
      <span className="w-full truncate text-left font-medium">{p.name}</span>
      <span className="w-full truncate text-left text-xs text-muted-foreground">
        {p.profile_count
          ? `${p.profile_count} perfis`
          : "Aguardando a varredura"}
      </span>
    </Button>
  )
  return (
    <div className="flex flex-col gap-3">
      <nav className="flex flex-col gap-1" aria-label="Projetos">
        {active.map(item)}
      </nav>
      {archived.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="px-3 text-[11px] font-medium text-muted-foreground uppercase">
            Arquivados
          </p>
          {archived.map(item)}
        </div>
      )}
      <Button
        variant="outline"
        className={cn("w-full", large && "h-11")}
        onClick={onNew}
      >
        <PlusIcon data-icon="inline-start" />
        Novo projeto
      </Button>
    </div>
  )
}

/* ---------- Visões (barra lateral do computador) ---------- */

export function ViewNav({ ws }: { ws: Workspace }) {
  const { data } = useData()
  const go = (v: View) => ws.setView(v)
  return (
    <div className="flex flex-col gap-4">
      <nav className="flex flex-col gap-0.5" aria-label="Triagem">
        <p className="px-3 pb-1.5 text-[11px] font-medium text-muted-foreground uppercase">
          Triagem
        </p>
        {VIEWS.filter((v) => VIEW_ICON[v.id]).map((v) => (
          <Button
            key={v.id}
            variant="ghost"
            className={navItem(ws.view === v.id)}
            onClick={() => go(v.id)}
            aria-current={ws.view === v.id ? "page" : undefined}
          >
            {VIEW_ICON[v.id]}
            {v.label}
            <span className="ml-auto text-xs text-muted-foreground tabular-nums">
              {ws.counts[v.id]}
            </span>
          </Button>
        ))}
      </nav>
      <nav className="flex flex-col gap-0.5" aria-label="Funil">
        <p className="px-3 pb-1.5 text-[11px] font-medium text-muted-foreground uppercase">
          Funil
        </p>
        {VIEWS.filter((v) => !VIEW_ICON[v.id]).map((v) => (
          <Button
            key={v.id}
            variant="ghost"
            className={navItem(ws.view === v.id)}
            onClick={() => go(v.id)}
            aria-current={ws.view === v.id ? "page" : undefined}
          >
            <StageDot stage={v.id as Stage} />
            {v.label}
            <span className="ml-auto text-xs text-muted-foreground tabular-nums">
              {ws.counts[v.id]}
            </span>
          </Button>
        ))}
      </nav>
      <nav className="flex flex-col gap-0.5" aria-label="Projeto">
        <Button
          variant="ghost"
          className={navItem(ws.view === "atividade")}
          onClick={() => go("atividade")}
          aria-current={ws.view === "atividade" ? "page" : undefined}
        >
          <HistoryIcon />
          Atividade
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {data.events.length || ""}
          </span>
        </Button>
        <Button
          variant="ghost"
          className={navItem(ws.view === "lixeira")}
          onClick={() => go("lixeira")}
          aria-current={ws.view === "lixeira" ? "page" : undefined}
        >
          <Trash2Icon />
          Lixeira
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {ws.counts.lixeira || ""}
          </span>
        </Button>
        <Button
          variant="ghost"
          className={navItem(ws.view === "mais")}
          onClick={() => go("mais")}
          aria-current={ws.view === "mais" ? "page" : undefined}
        >
          <EllipsisIcon />
          Mais
        </Button>
      </nav>
    </div>
  )
}

/* ---------- Faixa de visões da aba (celular) ---------- */

export function ViewChips({ ws }: { ws: Workspace }) {
  const tab = tabOf(ws.view)
  const ids = tab === "funil" ? FUNIL : TRIAGEM
  const strip = useRef<HTMLDivElement>(null)
  // A faixa rola sozinha até a visão ativa, inclusive quando ela muda por fora (projeto novo, voltar).
  useEffect(() => {
    strip.current
      ?.querySelector<HTMLElement>("[aria-selected=true]")
      ?.scrollIntoView({ inline: "nearest", block: "nearest" })
  }, [ws.view])
  if (tab !== "triagem" && tab !== "funil") return null
  return (
    <div
      ref={strip}
      className="scroll-contain flex shrink-0 snap-x scroll-px-3 [scrollbar-width:none] gap-2 overflow-x-auto px-3 pb-1"
      role="tablist"
      aria-label={tab === "funil" ? "Etapas do funil" : "Visões da triagem"}
    >
      {ids.map((id) => {
        const active = ws.view === id
        const label = VIEWS.find((v) => v.id === id)?.label
        return (
          <Button
            key={id}
            role="tab"
            aria-selected={active}
            variant={active ? "default" : "outline"}
            className="h-9 shrink-0 snap-start rounded-full px-3.5"
            onClick={() => ws.setView(id)}
          >
            {tab === "funil" && <StageDot stage={id as Stage} />}
            {label}
            <span
              className={cn(
                "tabular-nums",
                active ? "text-primary-foreground/70" : "text-muted-foreground"
              )}
            >
              {ws.counts[id]}
            </span>
          </Button>
        )
      })}
    </div>
  )
}

/* ---------- Menu ⋯ do projeto ---------- */

export function ProjectMenu({
  onHelp,
  trigger,
}: {
  onHelp?: () => void
  trigger: React.ReactElement
}) {
  const { project, data } = useData()
  const ops = useOps()
  const { theme, setTheme } = useTheme()
  const [renaming, setRenaming] = useState(false)
  if (!project) return null

  const live = data.profiles.filter((p) => !p.deleted_at)
  const shortlist = live.filter((p) => p.stage === "shortlist")
  const copy = async (text: string, what: string) =>
    toast.add(
      (await copyText(text))
        ? {
            title: `${what} copiad${what.endsWith("a") ? "a" : "o"}`,
            description: "Cole numa planilha, e-mail ou mensagem.",
            timeout: 3000,
          }
        : {
            type: "error",
            title: "Não consegui copiar",
            description: "Este navegador bloqueou a área de transferência.",
          }
    )

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={trigger} />
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="truncate">
              {project.name}
            </DropdownMenuLabel>
            <DropdownMenuItem
              className="min-h-9"
              disabled={!shortlist.length}
              onClick={() =>
                void share(
                  `Shortlist · ${project.name}`,
                  shortlist
                    .map((p) => `${p.name} - ${p.current} - ${p.url}`)
                    .join("\n")
                )
              }
            >
              <Share2Icon />
              Compartilhar shortlist ({shortlist.length})
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-9"
              disabled={!live.length}
              onClick={() => void copy(toCsv(live, data.notes), "CSV")}
            >
              <FileSpreadsheetIcon />
              Copiar CSV ({live.length})
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-9"
              onClick={() => document.getElementById("import-json")?.click()}
            >
              <FileUpIcon />
              Importar JSON da skill
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              className="min-h-9"
              onClick={() => setRenaming(true)}
            >
              <PencilIcon />
              Renomear
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-9"
              onClick={() =>
                void ops.archiveProject(project, !project.archived_at)
              }
            >
              {project.archived_at ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
              {project.archived_at ? "Reativar projeto" : "Arquivar projeto"}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-9"
              variant="destructive"
              onClick={() => void ops.trashProject(project)}
            >
              <Trash2Icon />
              Mandar projeto para a lixeira
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="min-h-9">
                {theme === "dark" ? (
                  <MoonIcon />
                ) : theme === "light" ? (
                  <SunIcon />
                ) : (
                  <MonitorIcon />
                )}
                Tema
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={theme}
                  onValueChange={(v) => setTheme(v as typeof theme)}
                >
                  <DropdownMenuRadioItem value="system" className="min-h-9">
                    Igual ao sistema
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="light" className="min-h-9">
                    Claro
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="dark" className="min-h-9">
                    Escuro
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            {onHelp && (
              <DropdownMenuItem className="min-h-9" onClick={onHelp}>
                <KeyboardIcon />
                Atalhos de teclado
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <RenameDialog
        open={renaming}
        onOpenChange={setRenaming}
        current={project.name}
        onSave={(name) => void ops.renameProject(project, name)}
      />
    </>
  )
}

export const MoreButton = (props: React.ComponentProps<typeof Button>) => (
  <Button
    variant="ghost"
    size="icon"
    aria-label="Mais ações do projeto"
    {...props}
  >
    <MoreHorizontalIcon />
  </Button>
)
