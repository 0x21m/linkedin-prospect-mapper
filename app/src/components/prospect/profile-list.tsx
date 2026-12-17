import { lazy, Suspense, useState } from "react"
import {
  ArrowDownUpIcon,
  CheckIcon,
  ClipboardCopyIcon,
  FileUpIcon,
  LayersIcon,
  ListChecksIcon,
  MapPinIcon,
  MessageSquareTextIcon,
  SearchIcon,
  StarIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import {
  ListSkeleton,
  ProfileAvatar,
  StageDot,
  StageMenu,
} from "@/components/prospect/bits"
import { SwipeRow } from "@/components/prospect/swipe-row"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Toggle } from "@/components/ui/toggle"
import { skillPrompt, stageOf } from "@/lib/core"
import { useData } from "@/lib/data"
import { copyText, useOps } from "@/lib/ops"
import type { Profile, Project } from "@/lib/types"
import { cn } from "@/lib/utils"
import type { Sort, Workspace } from "@/lib/workspace"

const QuickTriage = lazy(() => import("@/components/prospect/quick-triage"))

const SORTS: { id: Sort; label: string }[] = [
  { id: "page", label: "Página da busca" },
  { id: "name", label: "Nome (A–Z)" },
  { id: "notes", label: "Mais anotações" },
  { id: "recent", label: "Mexidos por último" },
]

export function ProfileRow({
  p,
  notes,
  selected,
  checked,
  selectable,
  onOpen,
  onCheck,
}: {
  p: Profile
  notes: number
  selected: boolean
  checked: boolean
  selectable: boolean
  onOpen: () => void
  onCheck: () => void
}) {
  const unseen = !p.seen_at
  return (
    <div
      className={cn(
        "group/row relative flex w-full items-start gap-3 rounded-md border border-transparent p-3 text-sm transition-colors",
        selected ? "border-border bg-accent" : "hover:bg-muted/50",
        checked && "bg-accent/60",
        p.stage === "descartado" && "opacity-60"
      )}
    >
      {selectable ? (
        <div className="relative z-10 size-10 shrink-0">
          <ProfileAvatar
            name={p.name}
            className={cn(
              "size-10 transition-opacity group-hover/row:opacity-0",
              checked && "opacity-0"
            )}
          />
          <Checkbox
            checked={checked}
            onCheckedChange={onCheck}
            aria-label={`Selecionar ${p.name}`}
            className={cn(
              "absolute inset-0 m-auto opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100",
              checked && "opacity-100"
            )}
          />
        </div>
      ) : (
        <ProfileAvatar name={p.name} className="size-10" />
      )}
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 flex-col gap-1 text-left outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
      >
        <span className="flex items-center gap-2">
          {unseen && (
            <span
              className="size-2 shrink-0 rounded-full bg-primary"
              aria-label="Não visto"
            />
          )}
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-foreground",
              unseen ? "font-semibold" : "font-medium"
            )}
          >
            {p.name}
          </span>
          {p.star && (
            <StarIcon
              className="size-3.5 shrink-0 fill-primary text-primary"
              aria-label="Especial"
            />
          )}
          {p.page > 0 && (
            <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
              p. {p.page}
            </span>
          )}
        </span>
        <span className="line-clamp-1 text-xs text-foreground/75">
          {p.current || p.headline}
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="min-w-0 truncate">
            {p.location || "Local não informado"}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1.5">
            {notes > 0 && (
              <span
                className="flex items-center gap-0.5"
                aria-label={notes === 1 ? "1 anotação" : `${notes} anotações`}
              >
                <MessageSquareTextIcon className="size-3" />
                {notes}
              </span>
            )}
            {p.stage !== "novo" && (
              <span className="flex items-center gap-1">
                <StageDot stage={p.stage} className="size-1.5" />
                {stageOf(p.stage).label}
              </span>
            )}
            {p.tier && (
              <Badge
                variant={p.tier === "ok" ? "default" : "outline"}
                className="h-4 px-1.5 text-[10px]"
              >
                {p.tier === "ok" ? "Aderente" : "Checar"}
              </Badge>
            )}
          </span>
        </span>
      </button>
    </div>
  )
}

export function ListToolbar({
  ws,
  searchRef,
}: {
  ws: Workspace
  searchRef?: React.Ref<HTMLInputElement>
}) {
  const [triage, setTriage] = useState(false)
  const novos = ws.rows.filter((p) => p.stage === "novo" && !p.deleted_at)
  return (
    <div className="flex items-center gap-2 px-3">
      <InputGroup className="flex-1">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          ref={searchRef}
          type="search"
          enterKeyHint="search"
          aria-label="Buscar perfis"
          placeholder="Buscar"
          value={ws.query}
          onChange={(e) => ws.setQuery(e.target.value)}
          onKeyDown={(e) =>
            e.key === "Escape" && (ws.setQuery(""), e.currentTarget.blur())
          }
        />
        {ws.query && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label="Limpar busca"
              onClick={() => ws.setQuery("")}
            >
              <XIcon />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      {novos.length > 0 && (
        <Button
          variant="outline"
          className="shrink-0 gap-1.5 tabular-nums"
          aria-label={`Triagem rápida: ${novos.length} novos`}
          onClick={() => setTriage(true)}
        >
          <LayersIcon data-icon="inline-start" />
          {novos.length}
        </Button>
      )}
      {triage && (
        <Suspense fallback={null}>
          <QuickTriage profiles={novos} onClose={() => setTriage(false)} />
        </Suspense>
      )}
      {ws.city && (
        <Toggle
          variant="outline"
          pressed={ws.cityOnly}
          onPressedChange={ws.setCityOnly}
          aria-label={`Só ${ws.city}`}
          className="shrink-0 gap-1.5"
        >
          <MapPinIcon />
          <span className="max-sm:sr-only">Só {ws.city}</span>
        </Toggle>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon"
              className="shrink-0"
              aria-label="Ordenar"
            />
          }
        >
          <ArrowDownUpIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Ordenar por</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={ws.sort}
              onValueChange={(v) => ws.setSort(v as Sort)}
            >
              {SORTS.map((s) => (
                <DropdownMenuRadioItem
                  key={s.id}
                  value={s.id}
                  className="min-h-9"
                >
                  {s.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

// Barra de ações em massa: aparece quando há perfis marcados no computador.
export function BulkBar({ ws }: { ws: Workspace }) {
  const ops = useOps()
  const rows = ws.checkedRows
  if (!rows.length) return null
  const done = () => ws.setChecked(new Set())
  return (
    <div className="mx-3 flex items-center gap-1 rounded-lg border bg-card p-1.5 pl-3 shadow-sm">
      <span className="text-sm font-medium whitespace-nowrap tabular-nums">
        {rows.length} selecionados
      </span>
      <div className="ml-auto flex items-center gap-1">
        <StageMenu
          value={null}
          onChange={(s) => void ops.setStage(rows, s).then((ok) => ok && done())}
          trigger={
            <Button variant="outline" size="sm">
              Mover para…
            </Button>
          }
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            void ops.setStar(rows, !rows.every((r) => r.star)).then((ok) => ok && done())
          }
        >
          <StarIcon data-icon="inline-start" />
          {rows.every((r) => r.star) ? "Tirar especial" : "Especial"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void ops.trash(rows).then((ok) => ok && done())}
        >
          <Trash2Icon data-icon="inline-start" />
          Lixeira
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Limpar seleção"
          onClick={done}
        >
          <XIcon />
        </Button>
      </div>
    </div>
  )
}

export function ProfileList({
  ws,
  touch,
  onOpen,
}: {
  ws: Workspace
  touch: boolean
  onOpen: (p: Profile) => void
}) {
  const { dataReady, project } = useData()
  const ops = useOps()
  if (!dataReady) return <ListSkeleton />
  if (project && project.profile_count === 0 && ws.rows.length === 0)
    return <AwaitingData project={project} />
  if (!ws.rows.length) {
    return (
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyTitle>
            {ws.query ? "Nenhum resultado" : "Nada por aqui"}
          </EmptyTitle>
          <EmptyDescription>
            {ws.query
              ? `Nenhum perfil com “${ws.query}” nesta visão.`
              : "Nenhum perfil nesta visão com esses filtros."}
          </EmptyDescription>
        </EmptyHeader>
        {(ws.query || ws.cityOnly) && (
          <EmptyContent>
            <Button
              variant="outline"
              onClick={() => (ws.setQuery(""), ws.setCityOnly(false))}
            >
              Limpar filtros
            </Button>
          </EmptyContent>
        )}
      </Empty>
    )
  }
  return (
    <div
      className="scroll-contain min-h-0 flex-1 overflow-y-auto"
      role="list"
      aria-label="Perfis"
    >
      <div className="flex flex-col gap-0.5 p-3 pt-0 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
        {ws.rows.map((p) => {
          const row = (
            <ProfileRow
              p={p}
              notes={ws.notesBy.get(p.id)?.length ?? 0}
              selected={!touch && p.id === ws.selectedId}
              checked={ws.checked.has(p.id)}
              selectable={!touch}
              onOpen={() => onOpen(p)}
              onCheck={() => ws.toggleCheck(p.id)}
            />
          )
          return (
            <div role="listitem" key={p.id} data-profile-id={p.id}>
              {touch ? (
                <SwipeRow
                  onRight={
                    p.stage === "shortlist"
                      ? undefined
                      : () => void ops.setStage([p], "shortlist")
                  }
                  onLeft={
                    p.stage === "descartado"
                      ? undefined
                      : () => void ops.setStage([p], "descartado")
                  }
                >
                  {row}
                </SwipeRow>
              ) : (
                row
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function AwaitingData({ project }: { project: Project }) {
  const [copied, setCopied] = useState(false)
  const { repoKind } = useData()
  const prompt = skillPrompt(project, 0, repoKind ?? "artifact")
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ListChecksIcon />
        </EmptyMedia>
        <EmptyTitle>Aguardando a varredura</EmptyTitle>
        <EmptyDescription>
          Peça ao Claude para rodar a skill linkedin-prospect-mapper com este
          pedido. Os perfis aparecem aqui sozinhos.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <p className="rounded-lg border bg-muted/30 p-3 text-left text-sm text-foreground/80 select-text">
          {prompt}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="outline"
            onClick={async () => {
              if (await copyText(prompt)) {
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }
            }}
          >
            {copied ? (
              <CheckIcon data-icon="inline-start" />
            ) : (
              <ClipboardCopyIcon data-icon="inline-start" />
            )}
            {copied ? "Copiado" : "Copiar pedido"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => document.getElementById("import-json")?.click()}
          >
            <FileUpIcon data-icon="inline-start" />
            Importar JSON
          </Button>
        </div>
      </EmptyContent>
    </Empty>
  )
}
