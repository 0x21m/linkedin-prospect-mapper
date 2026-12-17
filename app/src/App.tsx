import { useCallback, useEffect, useRef, useState } from "react"
import {
  ChevronLeftIcon,
  ChevronsUpDownIcon,
  FileUpIcon,
  FolderPlusIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react"

import { ActivityFeed } from "@/components/prospect/activity"
import {
  ErrorState,
  ListSkeleton,
  SyncStatus,
} from "@/components/prospect/bits"
import {
  CommandMenu,
  ShortcutsDialog,
} from "@/components/prospect/command-menu"
import {
  MoreButton,
  ProjectList,
  ProjectMenu,
  ViewChips,
  ViewNav,
} from "@/components/prospect/nav"
import { MoreView } from "@/components/prospect/more-view"
import { NewProjectDialog } from "@/components/prospect/new-project-dialog"
import { ProfileDetail } from "@/components/prospect/profile-detail"
import {
  BulkBar,
  ListToolbar,
  ProfileList,
} from "@/components/prospect/profile-list"
import {
  Dock,
  ScreenTitle,
  useScrollMemory,
} from "@/components/prospect/shell"
import { TrashView } from "@/components/prospect/trash-view"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerDescription,
  DrawerHeader,
  DrawerPanel,
  DrawerPopup,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { STAGES, viewLabel } from "@/lib/core"
import { useData } from "@/lib/data"
import { useOps } from "@/lib/ops"
import type { Criteria, Profile } from "@/lib/types"
import { useMedia, useWorkspace, type Workspace } from "@/lib/workspace"

const isEditable = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) ||
    !!t.closest("[role=dialog],[role=menu],[role=alertdialog]"))

export function App() {
  const { status, error, retry, project, projects } = useData()
  const [newOpen, setNewOpen] = useState(false)

  return (
    <>
      <ImportInput />
      {status === "loading" ? (
        <LoadingShell />
      ) : status === "error" ? (
        <div className="flex h-dvh items-center justify-center p-6">
          <ErrorState message={error} onRetry={retry} />
        </div>
      ) : project ? (
        <Main onNewProject={() => setNewOpen(true)} />
      ) : (
        <NoProject
          onNew={() => setNewOpen(true)}
          hasTrash={projects.some((p) => p.deleted_at)}
        />
      )}
      <NewProjectGate open={newOpen} onOpenChange={setNewOpen} />
    </>
  )
}

function NewProjectGate({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const { createProject, setProjectId } = useData()
  return (
    <NewProjectDialog
      open={open}
      onOpenChange={onOpenChange}
      onCreate={async (name: string, c: Criteria) => {
        const id = await createProject(name, c)
        setProjectId(id)
        onOpenChange(false)
      }}
    />
  )
}

// Um só <input type=file> no app: botões de importar em qualquer tela clicam nele pelo id.
function ImportInput() {
  const { importJson, project, setProjectId } = useData()
  return (
    <input
      id="import-json"
      type="file"
      accept="application/json,.json"
      className="hidden"
      onChange={async (e) => {
        const file = e.target.files?.[0]
        e.target.value = ""
        if (!file) return
        try {
          const id = await importJson(
            await file.text(),
            project && project.profile_count === 0 ? project : undefined
          )
          setProjectId(id)
        } catch (err) {
          toast.add({
            type: "error",
            title: "Não consegui importar",
            description: (err as Error).message,
            timeout: 8000,
          })
        }
      }}
    />
  )
}

function LoadingShell() {
  return (
    <div className="flex h-dvh flex-col gap-3 p-3 lg:flex-row" aria-busy="true">
      <div className="flex flex-col gap-3 max-lg:hidden lg:w-64">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
      <div className="flex flex-1 flex-col gap-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-full" />
        <ListSkeleton />
      </div>
      <p className="sr-only" role="status">
        Carregando seus projetos
      </p>
    </div>
  )
}

function NoProject({
  onNew,
  hasTrash,
}: {
  onNew: () => void
  hasTrash: boolean
}) {
  return (
    <div className="pt-safe flex h-dvh flex-col">
      <Empty className="flex-none pt-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderPlusIcon />
          </EmptyMedia>
          <EmptyTitle>Nenhum projeto ainda</EmptyTitle>
          <EmptyDescription>
            Crie um projeto com o alvo da pesquisa ou importe o JSON da skill
            linkedin-prospect-mapper.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row justify-center">
          <Button onClick={onNew}>
            <PlusIcon data-icon="inline-start" />
            Novo projeto
          </Button>
          <Button
            variant="outline"
            onClick={() => document.getElementById("import-json")?.click()}
          >
            <FileUpIcon data-icon="inline-start" />
            Importar JSON
          </Button>
        </EmptyContent>
      </Empty>
      {hasTrash && (
        <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col">
          <h2 className="px-4 pb-2 text-sm font-medium">Na lixeira</h2>
          <TrashView onOpen={() => {}} />
        </div>
      )}
    </div>
  )
}

/* ---------- Tela principal ---------- */

function Main({ onNewProject }: { onNewProject: () => void }) {
  const wide = useMedia("(min-width: 1024px)")
  const data = useData()
  const ops = useOps()
  const ws = useWorkspace()
  const [cmdOpen, setCmdOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [projectsOpen, setProjectsOpen] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)

  const p = ws.selected
  const scroll = useScrollMemory(!wide && !p ? ws.view : null)
  const notes = p
    ? data.data.notes
        .filter((n) => n.profile_id === p.id && !n.deleted_at)
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
    : []

  // Abrir um perfil muda o endereço: no celular empilha (o voltar do sistema fecha); no computador só troca.
  const open = useCallback(
    (target: Profile | string) => {
      const prof =
        typeof target === "string"
          ? data.data.profiles.find((x) => x.id === target)
          : target
      if (!prof) return
      data.markSeen(prof)
      ws.openProfile(prof.id, { replace: wide })
      if (wide)
        requestAnimationFrame(() =>
          document
            .querySelector(`[data-profile-id="${CSS.escape(prof.id)}"]`)
            ?.scrollIntoView({ block: "nearest" })
        )
    },
    [data, ws, wide]
  )

  // Perfil fechado (pelo app ou pelo voltar do sistema) fecha também a gaveta de anotação.
  useEffect(() => {
    if (!p) setComposerOpen(false)
  }, [p])

  // Atalhos de teclado (computador e iPad com teclado).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCmdOpen((o) => !o)
        return
      }
      if (isEditable(e.target) || e.altKey) return
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault()
        void data.undo()
        return
      }
      if (mod || e.repeat) return
      const idx = p ? ws.rows.findIndex((r) => r.id === p.id) : -1
      const key = e.key
      if (key === "j" || key === "k") {
        const next =
          ws.rows[
            key === "j"
              ? Math.min(ws.rows.length - 1, idx + 1)
              : Math.max(0, idx - 1)
          ]
        if (next) open(next)
      } else if (key === "/") {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (key === "?") {
        setHelpOpen(true)
      } else if (key === "Escape") {
        ws.setChecked(new Set())
      } else if (p && !p.deleted_at) {
        const stage = STAGES.find((s) => s.key === key)
        if (stage) void ops.setStage([p], stage.id)
        else if (key === "s") void ops.setStar([p], !p.star)
        else if (key === "#") void ops.trash([p])
        else if (key === "x") ws.toggleCheck(p.id)
        else if (key === "n") {
          e.preventDefault()
          if (wide) composerRef.current?.focus()
          else setComposerOpen(true)
        }
      }
    }
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  }, [data, ops, ws, p, open, wide])

  const screen =
    ws.view === "lixeira" ? (
      <TrashView onOpen={open} />
    ) : ws.view === "atividade" ? (
      <div className="scroll-contain min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <ActivityFeed onOpenProfile={open} />
      </div>
    ) : ws.view === "mais" ? (
      <MoreView
        ws={ws}
        onNewProject={onNewProject}
        onHelp={wide ? () => setHelpOpen(true) : undefined}
      />
    ) : (
      <>
        <ListToolbar ws={ws} searchRef={searchRef} />
        {wide && <BulkBar ws={ws} />}
        <ProfileList ws={ws} touch={!wide} onOpen={open} />
      </>
    )

  const overlays = (
    <>
      <CommandMenu
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        ws={ws}
        onOpenProfile={open}
        onNewProject={onNewProject}
      />
      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  )

  if (wide) {
    return (
      <div className="flex h-dvh flex-col gap-2 p-3">
        <header className="flex items-center gap-2">
          <div className="flex w-60 min-w-0 shrink-0">
            <ProjectSwitcher onNew={onNewProject} />
          </div>
          <Button
            variant="outline"
            className="mx-auto w-full max-w-md justify-start text-muted-foreground"
            onClick={() => setCmdOpen(true)}
          >
            <SearchIcon data-icon="inline-start" />
            Buscar perfil, visão ou ação
            <KbdGroup className="ml-auto">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </KbdGroup>
          </Button>
          <SyncStatus className="shrink-0 px-2" />
          <ProjectMenu
            onHelp={() => setHelpOpen(true)}
            trigger={<MoreButton />}
          />
        </header>
        <ResizablePanelGroup
          orientation="horizontal"
          className="min-h-0 flex-1 overflow-hidden rounded-xl border bg-background"
        >
          <ResizablePanel
            defaultSize="19%"
            minSize="15%"
            maxSize="28%"
            className="flex min-h-0 flex-col bg-sidebar"
          >
            <div className="scroll-contain min-h-0 flex-1 overflow-y-auto p-3">
              <ViewNav ws={ws} />
            </div>
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel
            defaultSize="34%"
            minSize="26%"
            className="flex min-h-0 flex-col gap-3"
          >
            <ListHeading ws={ws} />
            {screen}
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel
            defaultSize="47%"
            minSize="32%"
            className="flex min-h-0 flex-col"
          >
            <ProfileDetail
              p={p}
              notes={notes}
              touch={false}
              composerOpen={false}
              setComposerOpen={() => {}}
              composerRef={composerRef}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
        {overlays}
      </div>
    )
  }

  /* ---- celular: header em cima, Dock embaixo; o perfil empilha no lugar da lista e o Dock continua ---- */
  const idx = p ? ws.rows.findIndex((r) => r.id === p.id) : -1
  const backLabel = p
    ? viewLabel(ws.view)
    : ws.view === "lixeira"
      ? "Mais"
      : null
  const titled =
    ws.view === "atividade" || ws.view === "mais" || ws.view === "lixeira"

  return (
    <div className="pt-safe flex h-dvh flex-col">
      <header className="flex min-h-14 shrink-0 items-center gap-1 px-2">
        {backLabel ? (
          <>
            <Button
              variant="ghost"
              className="h-11 gap-1 px-2 text-base"
              onClick={() =>
                p ? ws.closeProfile() : ws.back({ view: "mais", profileId: null })
              }
            >
              <ChevronLeftIcon data-icon="inline-start" />
              {backLabel}
            </Button>
            {p && idx >= 0 && (
              <span className="ml-auto pr-3 text-xs text-muted-foreground tabular-nums">
                {idx + 1} de {ws.rows.length}
              </span>
            )}
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              className="h-11 min-w-0 flex-1 justify-start gap-1.5 px-2 text-base font-semibold"
              onClick={() => setProjectsOpen(true)}
            >
              <span className="truncate">{data.project?.name}</span>
              <ChevronsUpDownIcon
                data-icon="inline-end"
                className="text-muted-foreground"
              />
            </Button>
            <SyncStatus compact className="shrink-0 px-2" />
            <ProjectMenu trigger={<MoreButton className="size-11" />} />
          </>
        )}
      </header>
      {p ? (
        <div
          key={p.id}
          className="flex min-h-0 flex-1 animate-in flex-col duration-200 fade-in slide-in-from-right-6"
        >
          <ProfileDetail
            p={p}
            notes={notes}
            touch
            composerOpen={composerOpen}
            setComposerOpen={setComposerOpen}
          />
        </div>
      ) : (
        <>
          {titled ? (
            <ScreenTitle>{viewLabel(ws.view)}</ScreenTitle>
          ) : (
            <ViewChips ws={ws} />
          )}
          <div
            ref={scroll.ref}
            className="flex min-h-0 flex-1 flex-col gap-3 pt-2"
          >
            {screen}
          </div>
        </>
      )}
      <Dock ws={ws} onSearch={() => setCmdOpen(true)} onTop={scroll.toTop} />
      <Drawer open={projectsOpen} onOpenChange={setProjectsOpen}>
        <DrawerPopup showBar>
          <DrawerHeader>
            <DrawerTitle>Projetos</DrawerTitle>
            <DrawerDescription className="sr-only">
              Troque de projeto ou crie um novo.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerPanel>
            <ProjectList
              large
              onPick={() => setProjectsOpen(false)}
              onNew={() => {
                setProjectsOpen(false)
                onNewProject()
              }}
            />
          </DrawerPanel>
        </DrawerPopup>
      </Drawer>
      {overlays}
    </div>
  )
}

function ListHeading({ ws }: { ws: Workspace }) {
  const { project } = useData()
  return (
    <div className="flex flex-col gap-0.5 border-b px-4 pt-3.5 pb-3">
      <h1 className="truncate text-lg font-semibold tracking-tight">
        {viewLabel(ws.view)}
        {!["atividade", "lixeira", "mais"].includes(ws.view) && (
          <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">
            {ws.rows.length}
          </span>
        )}
      </h1>
      <p className="truncate text-xs text-muted-foreground">
        {project?.summary}
      </p>
    </div>
  )
}

function ProjectSwitcher({ onNew }: { onNew: () => void }) {
  const { projects, project, setProjectId } = useData()
  const live = projects.filter((p) => !p.deleted_at)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="h-10 min-w-0 flex-1 justify-start gap-1.5 px-2"
          />
        }
      >
        <span className="flex min-w-0 flex-col items-start">
          <span className="w-full truncate text-left text-sm font-semibold">
            {project?.name}
          </span>
          <span className="text-[11px] font-normal text-muted-foreground">
            {project?.archived_at
              ? "Arquivado"
              : `${project?.profile_count ?? 0} perfis`}
          </span>
        </span>
        <ChevronsUpDownIcon
          data-icon="inline-end"
          className="ml-auto text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Projetos</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={project?.id ?? ""}
            onValueChange={(v) => setProjectId(String(v))}
          >
            {live.map((p) => (
              <DropdownMenuRadioItem
                key={p.id}
                value={p.id}
                className="min-h-9"
              >
                <span className="truncate">{p.name}</span>
                {p.archived_at && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    arquivado
                  </span>
                )}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem className="min-h-9" onClick={onNew}>
            <PlusIcon />
            Novo projeto
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default App
