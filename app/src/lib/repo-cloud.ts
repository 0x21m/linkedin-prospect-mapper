// No Cloudflare: o mesmo contrato do repo, pela API do Worker (worker/index.ts), num banco D1 atrás do Cloudflare Access.
// Outro aparelho vê as mudanças ao voltar para o app ou em até 15 s: o app pergunta o contador de mudanças (rev).
import { EVENTS_WINDOW, type Collection, type Doc, type Repo } from "@/lib/repo"
import type { ActivityEvent, Note, Profile, Project } from "@/lib/types"
import { watcher } from "@/lib/watch"

const POLL = 15_000

type Data = { rev: number; profiles: Profile[]; notes: Note[]; events: ActivityEvent[] }

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      // Sessão do Access vencida vira redirecionamento para o login: tratado abaixo, em vez de erro de rede.
      redirect: "manual",
    })
  } catch {
    throw new Error("Sem conexão com o servidor. Confira a internet e tente de novo.")
  }
  if (res.type === "opaqueredirect" || res.status === 403)
    throw new Error("Seu acesso venceu. Recarregue a página para entrar de novo.")
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(err?.error ?? `Erro ${res.status} no servidor.`)
  }
  return (await res.json()) as T
}

const enc = encodeURIComponent
const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function cloudRepo(): Repo {
  const subs = new Set<() => void>()
  const refresh = () => subs.forEach((f) => f())
  const watch = watcher(subs, message)
  let rev: number | null = null

  // Mudança feita em outro aparelho: relê só quando o contador mudou e a aba está à vista.
  const check = async () => {
    if (document.visibilityState !== "visible" || !subs.size) return
    try {
      const r = await call<{ rev: number }>("GET", "rev")
      if (r.rev !== rev) refresh()
    } catch {
      // a próxima volta tenta de novo; erro de leitura aparece pelo watch
    }
  }
  setInterval(check, POLL)
  document.addEventListener("visibilitychange", () => void check())
  addEventListener("focus", () => void check())

  const read = async (id: string, events: number | "all") => {
    const d = await call<Data>("GET", `projects/${enc(id)}?events=${events}`)
    rev = d.rev
    return { profiles: d.profiles, notes: d.notes, events: d.events }
  }
  const write = async (method: string, col: Collection, id: string, body?: unknown) => {
    await call(method, `docs/${col}/${enc(id)}`, body)
    refresh()
  }

  return {
    kind: "cloud",
    watchProjects: (next, fail) =>
      watch(
        async () => {
          const r = await call<{ rev: number; rows: Project[] }>("GET", "projects")
          rev = r.rev
          return r.rows
        },
        next,
        fail
      ),
    watchProject: (id, next, fail) => watch(() => read(id, EVENTS_WINDOW), next, fail),
    load: (id) => read(id, "all"),
    put: (col: Collection, row: Doc) => write("PUT", col, row.id, row),
    patch: (col: Collection, id: string, fields: Record<string, unknown>) =>
      write("PATCH", col, id, JSON.parse(JSON.stringify(fields))),
    remove: (col: Collection, id: string) => write("DELETE", col, id),
  }
}
