// Fora do Claude: mesmo contrato do repo, num Postgres (PGlite) guardado no IndexedDB deste navegador.
// Uma tabela só: cada linha é um documento JSON de uma coleção, como no banco do artefato.
import type { PGliteInterface, Transaction } from "@electric-sql/pglite"
import { PGliteWorker } from "@electric-sql/pglite/worker"

import { parseSkillJson } from "@/lib/core"

import { EVENTS_WINDOW, type Collection, type Doc, type Repo } from "@/lib/repo"
import { LOCAL_KEY, type Store } from "@/lib/repo-local"
import { watcher } from "@/lib/watch"
import type { ActivityEvent, Note, Profile, Project } from "@/lib/types"

const SCHEMA = `
create table if not exists docs (
  col text not null,
  id text not null,
  doc jsonb not null,
  primary key (col, id)
);
create index if not exists docs_project on docs (col, (doc->>'project_id'));
`

const message = (e: unknown) =>
  `Erro no banco deste navegador: ${e instanceof Error ? e.message : String(e)}`

// Marca, no localStorage, que os dados do repo-local já foram copiados para o PGlite.
export const MIGRATED_KEY = "prospect-app:v2-pglite-migrated"

type KV = Pick<Storage, "getItem" | "setItem">

// Grava uma coleção inteira numa instrução. Nunca sobrescreve o que já está no banco.
const insertMissing = (db: Transaction, col: Collection, rows: Doc[]) =>
  db.query(
    `insert into docs (col, id, doc)
     select $1, e->>'id', e from jsonb_array_elements($2::jsonb) e
     on conflict (col, id) do nothing`,
    [col, JSON.stringify(rows)]
  )

// Primeira abertura: copia o que o repo-local guardou. A origem fica intacta, para voltar atrás.
async function migrate(db: PGliteInterface, storage: KV) {
  if (storage.getItem(MIGRATED_KEY)) return
  let old: Store | null = null
  try {
    old = JSON.parse(storage.getItem(LOCAL_KEY) ?? "null") as Store | null
  } catch {
    // ilegível: não copia, e o PGlite nunca escreve nessa chave, então ela fica como está
  }
  if (old) {
    await db.transaction(async (tx) => {
      for (const col of ["projects", "profiles", "notes", "events"] as const)
        await insertMissing(tx, col, old[col] ?? [])
    })
  }
  storage.setItem(MIGRATED_KEY, new Date().toISOString())
}

export async function pgliteRepo(
  db: PGliteInterface,
  storage?: KV
): Promise<Repo> {
  await db.exec(SCHEMA)
  if (storage) await migrate(db, storage)

  const list = async <T>(sql: string, params: unknown[]) =>
    (await db.query<{ doc: T }>(sql, params)).rows.map((r) => r.doc)
  const byProject = <T>(col: Collection, id: string) =>
    list<T>(`select doc from docs where col = $1 and doc->>'project_id' = $2`, [
      col,
      id,
    ])

  // Outras abas falam com o mesmo banco (pelo PGlite da aba líder); o canal só avisa que algo mudou.
  const channel = new BroadcastChannel("prospect-pglite")
  const subs = new Set<() => void>()
  const refresh = () => subs.forEach((f) => f())
  channel.onmessage = refresh
  const changed = () => {
    refresh()
    channel.postMessage(null)
  }

  const watch = watcher(subs, message)

  const write = async (sql: string, params: unknown[]) => {
    try {
      await db.query(sql, params)
    } catch (e) {
      throw new Error(message(e))
    }
    changed()
  }

  return {
    kind: "local",
    watchProjects: (next, fail) =>
      watch(
        () => list<Project>(`select doc from docs where col = 'projects'`, []),
        next,
        fail
      ),
    watchProject: (id, next, fail) =>
      watch(
        async () => {
          const [profiles, notes, events] = await Promise.all([
            byProject<Profile>("profiles", id),
            byProject<Note>("notes", id),
            list<ActivityEvent>(
              `select doc from docs where col = 'events' and doc->>'project_id' = $1
               order by doc->>'at' desc limit $2`,
              [id, EVENTS_WINDOW]
            ),
          ])
          return { profiles, notes, events }
        },
        next,
        fail
      ),
    async load(id) {
      const [profiles, notes, events] = await Promise.all([
        byProject<Profile>("profiles", id),
        byProject<Note>("notes", id),
        byProject<ActivityEvent>("events", id),
      ])
      return { profiles, notes, events }
    },
    put: (col: Collection, row: Doc) =>
      write(
        `insert into docs (col, id, doc) values ($1, $2, $3::jsonb)
         on conflict (col, id) do update set doc = excluded.doc`,
        [col, row.id, JSON.stringify(row)]
      ),
    // `||` junta no banco: só os campos dados mudam, numa única instrução.
    patch: (col: Collection, id: string, fields: Record<string, unknown>) =>
      write(
        `update docs set doc = doc || $3::jsonb where col = $1 and id = $2`,
        [col, id, JSON.stringify(fields)]
      ),
    remove: (col: Collection, id: string) =>
      write(`delete from docs where col = $1 and id = $2`, [col, id]),
  }
}

// O PGlite roda num worker. Com várias abas abertas, uma é a líder e as outras usam o banco dela
// (um IndexedDB aberto por duas cópias do Postgres se corromperia).
export async function openPglite(): Promise<Repo> {
  const w = new Worker(new URL("./pglite-worker.ts", import.meta.url), {
    type: "module",
  })
  let timer = 0
  const failed = new Promise<never>((_, reject) => {
    w.addEventListener("error", (e) => reject(new Error(e.message)))
    w.addEventListener("message", (e: MessageEvent) => {
      if (e.data?.type === "prospect-failed") reject(new Error(e.data.message))
    })
    // shortcut: tempo fixo; num celular muito lento o primeiro uso pode cair no localStorage. Medir antes de subir.
    timer = window.setTimeout(
      () => reject(new Error("O banco local demorou para abrir.")),
      20000
    )
  })
  failed.catch(() => {}) // depois de aberto, erro tardio do worker não vira erro solto no console
  try {
    const db = new PGliteWorker(w)
    const repo = await Promise.race([pgliteRepo(db, localStorage), failed])
    if (import.meta.env.DEV) await seedDev(db).catch(() => {})
    return repo
  } catch (e) {
    w.terminate()
    throw e
  } finally {
    clearTimeout(timer)
  }
}

// Só em desenvolvimento: carrega a pesquisa de exemplo de dev-data/ (fora do build) quando está vazio.
async function seedDev(db: PGliteWorker) {
  const { rows } = await db.query(
    `select 1 from docs where col = 'projects' limit 1`
  )
  if (rows.length) return
  const r = await fetch("/dev-data/gm-curitiba.json")
  if (!r.ok) return
  const { project, profiles } = parseSkillJson(await r.text())
  await db.transaction(async (tx) => {
    await insertMissing(tx, "projects", [project])
    await insertMissing(tx, "profiles", profiles)
  })
}
