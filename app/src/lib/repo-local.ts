// Reserva fora do Claude, quando o PGlite não abre: mesmo contrato, no localStorage deste navegador.
// O repo-pglite copia esta chave na primeira abertura e nunca escreve nela.
import { parseSkillJson } from "@/lib/core"
import { EVENTS_WINDOW, type Collection, type Doc, type Repo } from "@/lib/repo"
import type { ActivityEvent, Note, Profile, Project } from "@/lib/types"

export const LOCAL_KEY = "prospect-app:v2"
export type Store = {
  projects: Project[]
  profiles: Profile[]
  notes: Note[]
  events: ActivityEvent[]
}

function read(): Store {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    if (raw) return JSON.parse(raw) as Store
  } catch {
    // dado ilegível: começa vazio em vez de quebrar a tela
  }
  return { projects: [], profiles: [], notes: [], events: [] }
}

export function localRepo(): Repo {
  let store = read()
  const subs = new Set<() => void>()
  const notify = () => subs.forEach((f) => f())
  const save = () => {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(store))
    } catch {
      throw new Error("Não há espaço para salvar neste navegador.")
    }
    notify()
  }
  window.addEventListener("storage", (e) => {
    if (e.key === LOCAL_KEY) {
      store = read()
      notify()
    }
  })

  // Só em desenvolvimento: carrega a pesquisa de exemplo de dev-data/ (fora do build) quando está vazio.
  if (import.meta.env.DEV && !store.projects.length) {
    fetch("/dev-data/gm-curitiba.json")
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((t) => {
        const { project, profiles } = parseSkillJson(t)
        store = { ...store, projects: [project], profiles }
        save()
      })
      .catch(() => {})
  }

  const sub = (f: () => void) => {
    subs.add(f)
    f()
    return () => void subs.delete(f)
  }

  return {
    kind: "local",
    watchProjects: (next) => sub(() => next(store.projects, true)),
    watchProject: (id, next) =>
      sub(() =>
        next(
          {
            profiles: store.profiles.filter((p) => p.project_id === id),
            notes: store.notes.filter((n) => n.project_id === id),
            events: store.events
              .filter((e) => e.project_id === id)
              .sort((a, b) => b.at.localeCompare(a.at))
              .slice(0, EVENTS_WINDOW),
          },
          true
        )
      ),
    async load(id) {
      return {
        profiles: store.profiles.filter((p) => p.project_id === id),
        notes: store.notes.filter((n) => n.project_id === id),
        events: store.events.filter((e) => e.project_id === id),
      }
    },
    async patch(col: Collection, id: string, fields: Record<string, unknown>) {
      store = {
        ...store,
        [col]: (store[col] as Doc[]).map((r) =>
          r.id === id ? { ...r, ...fields } : r
        ),
      }
      save()
    },
    async put(col: Collection, row: Doc) {
      const list = store[col] as Doc[]
      const i = list.findIndex((r) => r.id === row.id)
      store = {
        ...store,
        [col]:
          i >= 0 ? list.map((r, j) => (j === i ? row : r)) : [...list, row],
      }
      save()
    },
    async remove(col: Collection, id: string) {
      store = {
        ...store,
        [col]: (store[col] as Doc[]).filter((r) => r.id !== id),
      }
      save()
    },
  }
}
