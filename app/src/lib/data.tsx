// Estado do app + todas as ações. Toda mudança passa por act(): grava, registra no histórico e oferece Desfazer.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { toast } from "@/components/ui/toast"
import {
  invert,
  isExpired,
  mergeBackup,
  newArrivals,
  now,
  parseBackup,
  parseSkillJson,
  planInsert,
  planUpdate,
  safeId,
  uid,
  undoable,
} from "@/lib/core"
import { connect, EVENTS_WINDOW, type Repo } from "@/lib/repo"
import type {
  ActivityEvent,
  AnyRow,
  Change,
  Criteria,
  Note,
  Profile,
  Project,
  ProjectData,
  Stage,
} from "@/lib/types"

type Status = "loading" | "ready" | "error"
const EMPTY: ProjectData = { profiles: [], notes: [], events: [] }
const LAST_KEY = "prospect-app:last-project"
const SEED_ID = "gm-curitiba-alimenticio"

type Ctx = {
  status: Status
  error: string
  retry: () => void
  repoKind: Repo["kind"] | null
  projects: Project[]
  project: Project | null
  setProjectId: (id: string) => void
  data: ProjectData
  dataReady: boolean
  stale: boolean
  saving: boolean
  online: boolean
  act: (
    label: string,
    changes: (Change | null)[],
    opts?: { projectId?: string; silent?: boolean }
  ) => Promise<void>
  undo: (eventId?: string) => Promise<void>
  canUndo: boolean
  liveIds: Set<string>
  purge: (
    label: string,
    targets: { table: "profiles" | "notes"; id: string }[]
  ) => Promise<void>
  purgeProject: (p: Project) => Promise<void>
  markSeen: (p: Profile) => void
  importJson: (text: string, into?: Project) => Promise<string>
  createProject: (name: string, criteria: Criteria) => Promise<string>
}

const DataContext = createContext<Ctx | null>(null)
export const useData = () => useContext(DataContext)!

// Fila simples: no máximo 6 gravações ao mesmo tempo, para não estourar o limite do banco em ações em massa.
function limiter(max: number) {
  let active = 0
  const waiting: (() => void)[] = []
  return async <T,>(fn: () => Promise<T>): Promise<T> => {
    if (active >= max) await new Promise<void>((r) => waiting.push(r))
    active++
    try {
      return await fn()
    } finally {
      active--
      waiting.shift()?.()
    }
  }
}

// Edições de anotação só levam o campo que mudou; o perfil dela vem da lista atual.
const profileIdOf = (c: Change, notes: Note[]) =>
  c.table === "profiles"
    ? c.id
    : c.table === "notes"
      ? (((c.after ?? c.before) as { profile_id?: string })?.profile_id ??
        notes.find((n) => n.id === c.id)?.profile_id)
      : undefined

export function DataProvider({ children }: { children: ReactNode }) {
  const [repo, setRepo] = useState<Repo | null>(null)
  const [status, setStatus] = useState<Status>("loading")
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [projects, setProjects] = useState<Project[]>([])
  const [projectsFresh, setProjectsFresh] = useState(false)
  const [projectId, setProjectIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_KEY)
    } catch {
      return null
    }
  })
  const [data, setData] = useState<ProjectData>(EMPTY)
  const [dataFor, setDataFor] = useState<string | null>(null)
  const [fresh, setFresh] = useState(false)
  const [stale, setStale] = useState(false)
  const [pending, setPending] = useState(0)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [undoStack, setUndoStack] = useState<ActivityEvent[]>([])
  const limit = useRef(limiter(6)).current
  const purgedFor = useRef(new Set<string>())
  // Perfis criados por ações deste aparelho: não contam como "chegaram da skill".
  const mine = useRef(new Set<string>())
  const shown = useRef<{ id: string; profiles: Profile[] } | null>(null)
  const projectName = useRef("")

  /* ---- conexão e assinaturas ---- */

  useEffect(() => {
    let off = () => {}
    let alive = true
    setStatus("loading")
    connect()
      .then((r) => {
        if (!alive) return
        setRepo(r)
        off = r.watchProjects(
          (rows, isFresh) => {
            setProjects(rows)
            setProjectsFresh(isFresh)
            setStatus("ready")
          },
          (msg) => {
            setError(msg)
            setStatus("error")
          }
        )
      })
      .catch((e: Error) => {
        if (!alive) return
        setError(e.message)
        setStatus("error")
      })
    return () => {
      alive = false
      off()
    }
  }, [attempt])

  const visibleProjects = useMemo(
    () =>
      [...projects].sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    [projects]
  )
  const project =
    visibleProjects.find((p) => p.id === projectId && !p.deleted_at) ??
    visibleProjects.find((p) => !p.deleted_at && !p.archived_at) ??
    visibleProjects.find((p) => !p.deleted_at) ??
    null
  const activeId = project?.id ?? null
  projectName.current = project?.name ?? ""

  useEffect(() => {
    if (!repo || !activeId) return
    setFresh(false)
    setStale(false)
    const timer = setTimeout(() => setStale(true), 10000)
    const off = repo.watchProject(
      activeId,
      (d, isFresh) => {
        // Chegaram perfis por fora (a skill gravou no banco): avisa e leva para Não vistos.
        const prev = shown.current
        if (prev?.id === activeId && prev.profiles.length) {
          const n = newArrivals(prev.profiles, d.profiles, mine.current).length
          if (n)
            toast.add({
              title: `${n === 1 ? "1 perfil novo" : `${n} perfis novos`} em ${projectName.current}`,
              description: "Chegaram da varredura da skill.",
              timeout: 10000,
              actionProps: {
                children: "Ver",
                onClick: () => {
                  location.hash = "#nao-vistos"
                },
              },
            })
        }
        shown.current = { id: activeId, profiles: d.profiles }
        setData(d)
        setDataFor(activeId)
        if (isFresh) {
          setFresh(true)
          setStale(false)
          clearTimeout(timer)
        }
      },
      (msg) => {
        clearTimeout(timer)
        setError(msg)
        setStatus("error")
      }
    )
    return () => {
      clearTimeout(timer)
      off()
    }
  }, [repo, activeId])

  useEffect(() => {
    const on = () => setOnline(true)
    const offline = () => setOnline(false)
    addEventListener("online", on)
    addEventListener("offline", offline)
    return () => {
      removeEventListener("online", on)
      removeEventListener("offline", offline)
    }
  }, [])

  const setProjectId = useCallback((id: string) => {
    setProjectIdState(id)
    try {
      localStorage.setItem(LAST_KEY, id)
    } catch {
      // sem armazenamento: só não lembra o último projeto
    }
  }, [])

  /* ---- gravação ---- */

  const track = useCallback(
    async (jobs: (() => Promise<void>)[]) => {
      setPending((n) => n + jobs.length)
      const results = await Promise.allSettled(
        jobs.map((j) => limit(j).finally(() => setPending((n) => n - 1)))
      )
      const failed = results.find((r) => r.status === "rejected") as
        PromiseRejectedResult | undefined
      if (failed)
        throw failed.reason instanceof Error
          ? failed.reason
          : new Error("Não consegui salvar.")
    },
    [limit]
  )

  const write = useCallback(
    (changes: Change[], at: string) =>
      track(
        changes.map((c) => () => {
          if (!repo)
            return Promise.reject(new Error("Sem conexão com o banco."))
          if (c.after === null) return repo.remove(c.table, c.id)
          if (c.before === null) return repo.put(c.table, c.after as AnyRow)
          return repo.patch(c.table, c.id, { ...c.after, updated_at: at })
        })
      ),
    [repo, track]
  )

  const fail = (e: unknown) =>
    toast.add({
      type: "error",
      title: "Não consegui salvar",
      description: (e as Error)?.message,
      timeout: 8000,
    })

  const act = useCallback<Ctx["act"]>(
    async (label, maybe, opts = {}) => {
      const changes = maybe.filter((c): c is Change => !!c)
      const pid = opts.projectId ?? activeId
      if (!changes.length || !repo || !pid) return
      const at = now()
      for (const c of changes)
        if (c.table === "profiles" && c.before === null) mine.current.add(c.id)
      const ev: ActivityEvent = {
        id: uid(),
        project_id: pid,
        profile_ids: [
          ...new Set(
            changes
              .map((c) => profileIdOf(c, data.notes))
              .filter((x): x is string => !!x)
          ),
        ],
        label,
        changes,
        at,
        undone: false,
      }
      try {
        await write(changes, at)
        await track([() => repo.put("events", ev)])
      } catch (e) {
        fail(e)
        return
      }
      setUndoStack((s) => [...s.slice(-49), ev])
      if (!opts.silent) {
        toast.add({
          title: label,
          timeout: 6000,
          actionProps: {
            children: "Desfazer",
            onClick: () => void undoRef.current(ev.id),
          },
        })
      }
      // O histórico guarda as últimas ações de cada projeto; as mais antigas saem para não lotar o banco.
      const old = data.events.slice(EVENTS_WINDOW - 50)
      if (old.length)
        void track(old.map((e) => () => repo.remove("events", e.id))).catch(
          () => {}
        )
    },
    [activeId, repo, write, track, data.events, data.notes]
  )

  const liveIds = useMemo(
    () =>
      new Set([...projects, ...data.profiles, ...data.notes].map((r) => r.id)),
    [projects, data.profiles, data.notes]
  )

  const undo = useCallback<Ctx["undo"]>(
    async (eventId) => {
      const ev = eventId
        ? (undoStack.find((e) => e.id === eventId) ??
          data.events.find((e) => e.id === eventId))
        : [...undoStack].reverse().find((e) => !e.undone)
      if (!ev || ev.undone || !repo) return
      if (!undoable(ev.changes, liveIds)) {
        toast.add({
          type: "warning",
          title: "Não dá para desfazer",
          description: "Algo desta ação já foi excluído para sempre.",
          timeout: 5000,
        })
        return
      }
      try {
        await write(invert(ev.changes), now())
        await track([() => repo.patch("events", ev.id, { undone: true })])
      } catch (e) {
        fail(e)
        return
      }
      setUndoStack((s) =>
        s.map((e) => (e.id === ev.id ? { ...e, undone: true } : e))
      )
      toast.add({ title: `Desfeito: ${ev.label}`, timeout: 3000 })
    },
    [undoStack, data.events, repo, write, track, liveIds]
  )
  const undoRef = useRef(undo)
  undoRef.current = undo

  // Excluir para sempre: sem desfazer (por isso a tela pede confirmação antes).
  const purge = useCallback<Ctx["purge"]>(
    async (label, targets) => {
      if (!repo || !activeId) return
      const notes = data.notes.filter((n) =>
        targets.some((t) => t.table === "profiles" && t.id === n.profile_id)
      )
      const all = [
        ...targets,
        ...notes.map((n) => ({ table: "notes" as const, id: n.id })),
      ]
      try {
        await track(all.map((t) => () => repo.remove(t.table, t.id)))
        await track([
          () =>
            repo.put("events", {
              id: uid(),
              project_id: activeId,
              profile_ids: targets
                .filter((t) => t.table === "profiles")
                .map((t) => t.id),
              label,
              changes: [],
              at: now(),
              undone: false,
            }),
        ])
        toast.add({ title: label, timeout: 4000 })
      } catch (e) {
        fail(e)
      }
    },
    [repo, activeId, data.notes, track]
  )

  const purgeProject = useCallback<Ctx["purgeProject"]>(
    async (p) => {
      if (!repo) return
      try {
        const d = await repo.load(p.id)
        await track([
          ...d.profiles.map((r) => () => repo.remove("profiles", r.id)),
          ...d.notes.map((r) => () => repo.remove("notes", r.id)),
          ...d.events.map((r) => () => repo.remove("events", r.id)),
          () => repo.remove("projects", p.id),
        ])
        toast.add({
          title: `Projeto “${p.name}” excluído para sempre`,
          timeout: 4000,
        })
      } catch (e) {
        fail(e)
      }
    },
    [repo, track]
  )

  const markSeen = useCallback(
    (p: Profile) => {
      if (p.seen_at || !repo) return
      void track([
        () => repo.patch("profiles", p.id, { seen_at: now() }),
      ]).catch(() => {})
    },
    [repo, track]
  )

  const importJson = useCallback<Ctx["importJson"]>(
    async (text, into) => {
      if (!repo) throw new Error("Sem conexão com o banco.")
      // Backup de outra forma do app (artefato, localhost, Cloudflare): junta, sem apagar nada daqui.
      const backup = parseBackup(text)
      if (backup) {
        const here = projects.find((p) => p.id === backup.project.id)
        const have = here
          ? await repo.load(here.id)
          : { profiles: [], notes: [], events: [] }
        const rows = mergeBackup(backup, here, have)
        await track(rows.map((r) => () => repo.put(r.col, r.row)))
        toast.add({
          title: rows.length
            ? `Backup importado: ${rows.length} itens novos ou mais recentes`
            : "Nada mais novo neste backup",
          timeout: 5000,
        })
        return backup.project.id
      }
      let target = into
      let existing: Profile[] =
        into && into.id === activeId ? data.profiles : []
      const probe = parseSkillJson(text)
      if (!target) target = projects.find((p) => p.id === probe.project.id)
      if (target && target.id !== activeId)
        existing = (await repo.load(target.id)).profiles
      const { project, profiles } = target
        ? parseSkillJson(text, { project: target, profiles: existing })
        : probe
      const byId = new Map(existing.map((p) => [p.id, p]))
      const keep = [
        "name",
        "headline",
        "current",
        "location",
        "url",
        "page",
        "tier",
        "why",
        "ai_star",
      ] as const
      const changes: (Change | null)[] = [
        target
          ? planUpdate("projects", target, {
              summary: project.summary,
              profile_count: project.profile_count,
            })
          : planInsert("projects", project),
        ...profiles.map((p) => {
          const old = byId.get(p.id)
          if (!old) return planInsert("profiles", p)
          const patch: Partial<Profile> = {}
          for (const k of keep) (patch as Record<string, unknown>)[k] = p[k]
          return planUpdate("profiles", old, patch)
        }),
      ]
      const added = profiles.filter((p) => !byId.has(p.id)).length
      await act(
        target
          ? `${added} perfis novos, ${profiles.length - added} atualizados`
          : `${profiles.length} perfis importados`,
        changes,
        {
          projectId: project.id,
        }
      )
      return project.id
    },
    [repo, activeId, data.profiles, projects, act, track]
  )

  const createProject = useCallback<Ctx["createProject"]>(
    async (name, criteria) => {
      const at = now()
      const p: Project = {
        id: `p-${safeId(name).toLowerCase().slice(0, 40)}-${uid().slice(0, 6)}`,
        name,
        criteria,
        summary: "Aguardando a varredura da skill.",
        archived_at: null,
        profile_count: 0,
        created_at: at,
        updated_at: at,
        deleted_at: null,
      }
      await act("Projeto criado", [planInsert("projects", p)], {
        projectId: p.id,
      })
      return p.id
    },
    [act]
  )

  /* ---- manutenção ao abrir: lixeira vencida e dados da versão antiga ---- */

  useEffect(() => {
    if (
      !repo ||
      !fresh ||
      !activeId ||
      dataFor !== activeId ||
      purgedFor.current.has(activeId)
    )
      return
    purgedFor.current.add(activeId)
    const expired = [
      ...data.profiles
        .filter((p) => isExpired(p.deleted_at))
        .map((p) => ({ table: "profiles" as const, id: p.id })),
      ...data.notes
        .filter((n) => isExpired(n.deleted_at))
        .map((n) => ({ table: "notes" as const, id: n.id })),
    ]
    if (expired.length)
      void purge(
        `${expired.length} itens com mais de 30 dias saíram da lixeira`,
        expired
      )
  }, [repo, fresh, activeId, dataFor, data, purge])

  useEffect(() => {
    if (!repo || !projectsFresh) return
    for (const p of projects) if (isExpired(p.deleted_at)) void purgeProject(p)
  }, [repo, projectsFresh, projects, purgeProject])

  // A versão 1 guardava etapas, estrelas e anotações só no aparelho. Leva isso para o banco uma vez.
  const migrated = useRef(false)
  useEffect(() => {
    if (
      migrated.current ||
      !repo ||
      repo.kind !== "artifact" ||
      !fresh ||
      dataFor !== SEED_ID
    )
      return
    migrated.current = true
    let old: {
      state?: Record<
        string,
        {
          stage?: Stage
          star?: boolean
          notes?: { id: string; text: string; date: string }[]
        }
      >
    }
    try {
      if (localStorage.getItem("prospect-app:v1-migrated")) return
      old = JSON.parse(localStorage.getItem("prospect-app:v1") ?? "{}")
    } catch {
      return
    }
    const byId = new Map(data.profiles.map((p) => [p.id, p]))
    const noteIds = new Set(data.notes.map((n) => n.id))
    const changes: (Change | null)[] = []
    for (const [slug, st] of Object.entries(old.state ?? {})) {
      const p = byId.get(`${SEED_ID}--${safeId(slug)}`)
      if (!p) continue
      changes.push(
        planUpdate("profiles", p, {
          ...(st.stage ? { stage: st.stage } : {}),
          ...(st.star !== undefined ? { star: st.star } : {}),
        })
      )
      for (const n of st.notes ?? []) {
        if (noteIds.has(n.id)) continue
        changes.push(
          planInsert("notes", {
            id: n.id,
            project_id: SEED_ID,
            profile_id: p.id,
            text: n.text,
            created_at: n.date,
            updated_at: n.date,
            deleted_at: null,
          })
        )
      }
    }
    void act(
      "Anotações e etapas deste aparelho trazidas para o banco",
      changes,
      { projectId: SEED_ID }
    ).then(() => {
      try {
        localStorage.setItem("prospect-app:v1-migrated", now())
      } catch {
        // sem armazenamento: a migração pode rodar de novo, mas não duplica (ids preservados)
      }
    })
  }, [repo, fresh, dataFor, data, act])

  const value: Ctx = {
    status,
    error,
    retry: () => setAttempt((n) => n + 1),
    repoKind: repo?.kind ?? null,
    projects: visibleProjects,
    project,
    setProjectId,
    data: dataFor === activeId ? data : EMPTY,
    dataReady: dataFor === activeId,
    stale,
    saving: pending > 0,
    online,
    act,
    undo,
    canUndo: undoStack.some((e) => !e.undone),
    liveIds,
    purge,
    purgeProject,
    markSeen,
    importJson,
    createProject,
  }
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
