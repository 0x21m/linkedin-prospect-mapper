import type { ReactElement } from "react"
import {
  CheckIcon,
  CloudOffIcon,
  RefreshCwIcon,
  TriangleAlertIcon,
} from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuShortcut,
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
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { initials, STAGES, stageOf } from "@/lib/core"
import { useData } from "@/lib/data"
import type { Profile, Stage } from "@/lib/types"
import { cn } from "@/lib/utils"

export const StageDot = ({
  stage,
  className,
}: {
  stage: Stage
  className?: string
}) => (
  <span
    className={cn(
      "size-2 shrink-0 rounded-full",
      stageOf(stage).dot,
      className
    )}
    aria-hidden
  />
)

export const TierBadge = ({
  tier,
  long,
}: {
  tier: Profile["tier"]
  long?: boolean
}) =>
  tier ? (
    <Badge variant={tier === "ok" ? "default" : "outline"}>
      {tier === "ok" ? "Aderente" : long ? "Quase aderente" : "Checar"}
    </Badge>
  ) : null

export const ProfileAvatar = ({
  name,
  className,
}: {
  name: string
  className?: string
}) => (
  <Avatar className={cn("shrink-0", className)}>
    <AvatarFallback>{initials(name)}</AvatarFallback>
  </Avatar>
)

export function StageMenu({
  value,
  onChange,
  trigger,
  shortcuts,
}: {
  value: Stage | null
  onChange: (s: Stage) => void
  trigger: ReactElement
  shortcuts?: boolean
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Mover para a etapa</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={value ?? ""}
            onValueChange={(v) => onChange(v as Stage)}
          >
            {STAGES.map((s) => (
              <DropdownMenuRadioItem
                key={s.id}
                value={s.id}
                className="min-h-9"
                closeOnClick
              >
                <StageDot stage={s.id} />
                {s.label}
                {shortcuts && (
                  <DropdownMenuShortcut>{s.key}</DropdownMenuShortcut>
                )}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// Indicador discreto: o que está acontecendo com o que você acabou de fazer.
export function SyncStatus({
  className,
  compact,
}: {
  className?: string
  compact?: boolean
}) {
  const { saving, online, stale, repoKind } = useData()
  const state = !online
    ? {
        icon: <CloudOffIcon />,
        text: "Sem conexão, sincroniza depois",
        tone: "text-amber-600 dark:text-amber-400",
      }
    : saving
      ? { icon: <Spinner />, text: "Salvando…", tone: "text-muted-foreground" }
      : stale
        ? {
            icon: <TriangleAlertIcon />,
            text: "Pode estar desatualizado",
            tone: "text-amber-600 dark:text-amber-400",
          }
        : {
            icon: <CheckIcon />,
            text: repoKind === "local" ? "Salvo neste navegador" : "Salvo",
            tone: "text-muted-foreground",
          }
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center gap-1.5 text-xs [&_svg]:size-3.5",
        state.tone,
        className
      )}
    >
      {state.icon}
      <span className={cn(compact && "sr-only")}>{state.text}</span>
    </span>
  )
}

export const ListSkeleton = () => (
  <div
    className="flex flex-col gap-1 p-3"
    aria-busy="true"
    aria-label="Carregando perfis"
  >
    {Array.from({ length: 7 }, (_, i) => (
      <div key={i} className="flex items-start gap-3 p-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-3 w-4/5" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
    ))}
  </div>
)

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TriangleAlertIcon />
        </EmptyMedia>
        <EmptyTitle>Não consegui carregar seus projetos</EmptyTitle>
        <EmptyDescription>{message}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={onRetry}>
          <RefreshCwIcon data-icon="inline-start" />
          Tentar de novo
        </Button>
      </EmptyContent>
    </Empty>
  )
}
