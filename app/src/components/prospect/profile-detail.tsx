import { useState } from "react"
import { format, formatDistanceToNow } from "date-fns"
import { ptBR } from "date-fns/locale"
import {
  ExternalLinkIcon,
  ListPlusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Share2Icon,
  SmartphoneIcon,
  SquarePenIcon,
  StarIcon,
  Trash2Icon,
  Undo2Icon,
  UserRoundIcon,
} from "lucide-react"

import { ActivityFeed } from "@/components/prospect/activity"
import {
  ProfileAvatar,
  StageDot,
  StageMenu,
  TierBadge,
} from "@/components/prospect/bits"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Kbd } from "@/components/ui/kbd"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { firstName, stageOf } from "@/lib/core"
import { inArtifact, share, useOps } from "@/lib/ops"
import { sameRole } from "@/lib/role"
import type { Note, Profile } from "@/lib/types"
import { cn } from "@/lib/utils"

// Só nome, cargo e link: as anotações ficam no app.
const shareProfile = (p: Profile) =>
  share(p.name, [p.name, p.current || p.headline, p.url].filter(Boolean).join("\n"))

// O link https costuma abrir o app quando ele está instalado; este força o app (sem troca automática, para não abrir duas vezes).
const appUrl = (url: string) => {
  const slug = /linkedin\.com\/in\/([^/?#]+)/.exec(url)?.[1]
  return slug ? `linkedin://in/${slug}` : null
}

// Botão de ícone com dica só no computador; no toque a dica nunca aparece, então o rótulo fica no leitor de tela.
function IconAction({
  label,
  onClick,
  children,
  touch,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
  touch: boolean
}) {
  const button = (
    <Button variant="ghost" size="icon" aria-label={label} onClick={onClick} />
  )
  if (touch)
    return (
      <Button variant="ghost" size="icon" aria-label={label} onClick={onClick}>
        {children}
      </Button>
    )
  return (
    <Tooltip>
      <TooltipTrigger render={button}>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function ProfileDetail({
  p,
  notes,
  touch,
  composerOpen,
  setComposerOpen,
  composerRef,
}: {
  p: Profile | null
  notes: Note[]
  touch: boolean
  composerOpen: boolean
  setComposerOpen: (o: boolean) => void
  composerRef?: React.Ref<HTMLTextAreaElement>
}) {
  if (!p) {
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UserRoundIcon />
          </EmptyMedia>
          <EmptyTitle>Nenhum perfil aberto</EmptyTitle>
          <EmptyDescription>
            Escolha um perfil na lista. Use <Kbd>j</Kbd> e <Kbd>k</Kbd> para
            andar entre eles.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  return (
    <DetailBody
      key={p.id}
      p={p}
      notes={notes}
      touch={touch}
      composerOpen={composerOpen}
      setComposerOpen={setComposerOpen}
      composerRef={composerRef}
    />
  )
}

function DetailBody({
  p,
  notes,
  touch,
  composerOpen,
  setComposerOpen,
  composerRef,
}: {
  p: Profile
  notes: Note[]
  touch: boolean
  composerOpen: boolean
  setComposerOpen: (o: boolean) => void
  composerRef?: React.Ref<HTMLTextAreaElement>
}) {
  const ops = useOps()
  const [tab, setTab] = useState("notas")
  const stage = stageOf(p.stage)
  const trashed = !!p.deleted_at

  const stageButton = (
    <Button
      variant="outline"
      size={touch ? "lg" : "sm"}
      className={cn(touch && "h-11")}
      disabled={trashed}
    >
      <StageDot stage={p.stage} />
      {stage.label}
    </Button>
  )

  return (
    <div className="flex h-full min-h-0 flex-col">
      {!touch && (
        <>
          <div className="flex items-center gap-1 p-3">
            <IconAction
              touch={touch}
              label={
                p.star ? "Tirar dos especiais (s)" : "Marcar como especial (s)"
              }
              onClick={() => void ops.setStar([p], !p.star)}
            >
              <StarIcon className={cn(p.star && "fill-primary text-primary")} />
            </IconAction>
            <StageMenu
              value={p.stage}
              onChange={(s) => void ops.setStage([p], s)}
              trigger={stageButton}
              shortcuts
            />
            {p.stage === "novo" && !trashed && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void ops.setStage([p], "shortlist")}
              >
                <ListPlusIcon data-icon="inline-start" />
                Shortlist
              </Button>
            )}
            <div className="ml-auto flex items-center gap-0.5">
              <IconAction
                touch={touch}
                label="Compartilhar perfil"
                onClick={() => void shareProfile(p)}
              >
                <Share2Icon />
              </IconAction>
              {!trashed && (
                <IconAction
                  touch={touch}
                  label="Mandar para a lixeira (#)"
                  onClick={() => void ops.trash([p])}
                >
                  <Trash2Icon />
                </IconAction>
              )}
              <a
                className={buttonVariants({ variant: "outline", size: "sm" })}
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
                <ExternalLinkIcon data-icon="inline-end" />
              </a>
            </div>
          </div>
          <div className="border-b" />
        </>
      )}
      {touch && (
        <MobileActionBar
          p={p}
          trashed={trashed}
          stageButton={stageButton}
          onNote={() => setComposerOpen(true)}
        />
      )}

      <div className="scroll-contain min-h-0 flex-1 overflow-y-auto">
        {trashed && (
          <Alert className="m-4 mb-0 w-auto">
            <Trash2Icon />
            <AlertTitle>Este perfil está na lixeira</AlertTitle>
            <AlertDescription>
              Some sozinho{" "}
              {formatDistanceToNow(
                new Date(Date.parse(p.deleted_at!) + 30 * 864e5),
                { addSuffix: true, locale: ptBR }
              )}
              .
            </AlertDescription>
            <AlertAction>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void ops.restore([p])}
              >
                <Undo2Icon data-icon="inline-start" />
                Restaurar
              </Button>
            </AlertAction>
          </Alert>
        )}

        <header className="flex items-start gap-3 border-b p-4">
          <ProfileAvatar name={p.name} className="size-12 max-sm:hidden" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg leading-snug font-semibold tracking-tight text-balance">
                {p.name}
              </h2>
              <TierBadge tier={p.tier} long />
              {p.star && (
                <Badge variant="secondary">
                  <StarIcon data-icon="inline-start" />
                  Especial
                </Badge>
              )}
            </div>
            <p className="text-sm text-foreground/80">{p.headline}</p>
            <p className="text-xs text-muted-foreground">
              {[
                sameRole(p.current, p.headline) ? "" : p.current,
                p.location,
                p.page ? `página ${p.page} da busca` : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </header>

        <section className="flex flex-col gap-2 p-4 pb-2">
          <h3 className="text-[11px] font-medium text-muted-foreground uppercase">
            Análise
          </h3>
          {p.why ? (
            <p className="rounded-lg border border-border/60 bg-muted/20 p-4 text-sm text-foreground/80 select-text">
              {p.why}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Perfil só mapeado, sem análise da skill. Use as anotações para
              registrar sua triagem.
            </p>
          )}
        </section>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(String(v))}
          className="gap-3 px-4 pt-2 pb-4"
        >
          <TabsList variant="line">
            <TabsTrigger value="notas">
              Anotações{notes.length > 0 && ` (${notes.length})`}
            </TabsTrigger>
            <TabsTrigger value="atividade">Atividade</TabsTrigger>
          </TabsList>
          <TabsContent value="notas" className="flex flex-col gap-2">
            {notes.length === 0 && (
              <p className="py-2 text-sm text-muted-foreground">
                Nenhuma anotação ainda.
              </p>
            )}
            {notes.map((n) => (
              <NoteCard key={n.id} n={n} />
            ))}
          </TabsContent>
          <TabsContent value="atividade">
            <ActivityFeed profileId={p.id} />
          </TabsContent>
        </Tabs>
      </div>

      {touch ? (
        <>
          <Drawer open={composerOpen} onOpenChange={setComposerOpen}>
            <DrawerPopup showBar>
              <DrawerHeader>
                <DrawerTitle>Anotação sobre {firstName(p.name)}</DrawerTitle>
                <DrawerDescription className="sr-only">
                  Escreva e toque em Salvar.
                </DrawerDescription>
              </DrawerHeader>
              <DrawerPanel>
                <Composer
                  p={p}
                  autoFocus
                  touch
                  onDone={() => setComposerOpen(false)}
                />
              </DrawerPanel>
            </DrawerPopup>
          </Drawer>
        </>
      ) : (
        !trashed && (
          <div className="border-t p-3">
            <Composer p={p} touch={false} textareaRef={composerRef} />
          </div>
        )
      )}
    </div>
  )
}

// Celular: barra de ferramentas logo abaixo do header, fixa ao rolar (fica fora da rolagem); o Dock tem o espaço de baixo.
function MobileActionBar({
  p,
  trashed,
  stageButton,
  onNote,
}: {
  p: Profile
  trashed: boolean
  stageButton: React.ReactElement
  onNote: () => void
}) {
  const ops = useOps()
  if (trashed) return null
  return (
    <nav
      aria-label="Ações do perfil"
      className="flex shrink-0 items-center gap-1 border-b px-2 pb-1.5"
    >
      <StageMenu
        value={p.stage}
        onChange={(s) => void ops.setStage([p], s)}
        trigger={stageButton}
      />
      <Button
        variant="ghost"
        size="icon-lg"
        className="size-11"
        aria-label={p.star ? "Tirar dos especiais" : "Marcar como especial"}
        aria-pressed={p.star}
        onClick={() => void ops.setStar([p], !p.star)}
      >
        <StarIcon className={cn(p.star && "fill-primary text-primary")} />
      </Button>
      <Button variant="ghost" size="lg" className="h-11" onClick={onNote}>
        <SquarePenIcon data-icon="inline-start" />
        Anotar
      </Button>
      <div className="ml-auto flex items-center gap-1">
        <a
          className={buttonVariants({
            variant: "ghost",
            size: "icon-lg",
            className: "size-11",
          })}
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir no LinkedIn"
        >
          <ExternalLinkIcon />
        </a>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                className="size-11"
                aria-label="Mais ações"
              />
            }
          >
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="min-h-10"
                onClick={() => void shareProfile(p)}
              >
                <Share2Icon />
                Compartilhar perfil
              </DropdownMenuItem>
              {!inArtifact() && appUrl(p.url) && (
                <DropdownMenuItem
                  className="min-h-10"
                  render={<a href={appUrl(p.url)!} />}
                >
                  <SmartphoneIcon />
                  Abrir no app do LinkedIn
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                className="min-h-10"
                onClick={() => void ops.trash([p])}
              >
                <Trash2Icon />
                Mandar para a lixeira
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  )
}

function Composer({
  p,
  touch,
  autoFocus,
  onDone,
  textareaRef,
}: {
  p: Profile
  touch: boolean
  autoFocus?: boolean
  onDone?: () => void
  textareaRef?: React.Ref<HTMLTextAreaElement>
}) {
  const ops = useOps()
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const save = async () => {
    const text = draft.trim()
    if (!text || busy) return
    setBusy(true)
    await ops.addNote(p, text)
    setBusy(false)
    setDraft("")
    onDone?.()
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      className="overflow-hidden rounded-lg border bg-muted/20 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
    >
      <Textarea
        ref={textareaRef}
        autoFocus={autoFocus}
        enterKeyHint={touch ? "send" : undefined}
        aria-label={`Anotação sobre ${firstName(p.name)}`}
        className="max-h-48 min-h-20 resize-none rounded-none border-0 bg-transparent p-3 shadow-none focus-visible:ring-0 dark:bg-transparent"
        placeholder={`Anotação sobre ${firstName(p.name)}…`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            (e.ctrlKey || e.metaKey || (touch && !e.shiftKey))
          ) {
            e.preventDefault()
            void save()
          }
          if (e.key === "Escape") e.currentTarget.blur()
        }}
      />
      <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
        {!touch && (
          <span className="text-xs text-muted-foreground">
            <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> salva
          </span>
        )}
        <Button
          type="submit"
          variant="secondary"
          size={touch ? "lg" : "sm"}
          className="ml-auto"
          disabled={!draft.trim() || busy}
        >
          {busy && <Spinner data-icon="inline-start" />}
          Salvar anotação
        </Button>
      </div>
    </form>
  )
}

function NoteCard({ n }: { n: Note }) {
  const ops = useOps()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(n.text)
  const save = () => {
    const t = text.trim()
    if (t && t !== n.text) void ops.editNote(n, t)
    setEditing(false)
  }
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-border/60 bg-muted/20 p-4 pt-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <time
          dateTime={n.created_at}
          title={format(new Date(n.created_at), "dd/MM/yyyy HH:mm")}
        >
          {formatDistanceToNow(new Date(n.created_at), {
            addSuffix: true,
            locale: ptBR,
          })}
        </time>
        {n.updated_at !== n.created_at && <span>· editada</span>}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="ml-auto"
                aria-label="Ações da anotação"
              />
            }
          >
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="min-h-9"
                onClick={() => (setText(n.text), setEditing(true))}
              >
                <PencilIcon />
                Editar
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                className="min-h-9"
                onClick={() => void ops.trashNote(n)}
              >
                <Trash2Icon />
                Mandar para a lixeira
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Textarea
            autoFocus
            aria-label="Editar anotação"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                save()
              }
              if (e.key === "Escape") setEditing(false)
            }}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditing(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={!text.trim()}>
              Salvar
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-sm whitespace-pre-wrap text-foreground/80 select-text">
          {n.text}
        </p>
      )}
    </article>
  )
}
