// Banco do artefato do Claude: documentos em coleções planas, uma por tabela, filtradas por project_id.
import { EVENTS_WINDOW, type Collection, type Doc, type Repo } from "@/lib/repo"
import type {
  ActivityEvent,
  Note,
  Profile,
  Project,
  ProjectData,
} from "@/lib/types"

type DbError = { code: string; message: string }
type DocSnap = { id: string; data(): Record<string, unknown> | undefined }
type QuerySnap = { docs: DocSnap[]; metadata: { fromCache: boolean } }
type Query = {
  where(field: string, op: string, value: unknown): Query
  orderBy(field: string, dir?: "asc" | "desc"): Query
  limit(n: number): Query
  onSnapshot(
    next: (s: QuerySnap) => void,
    error?: (e: DbError) => void
  ): () => void
  get(): Promise<QuerySnap>
}
type Ref = Query & {
  doc(id: string): {
    set(d: Record<string, unknown>): Promise<void>
    update(d: Record<string, unknown>): Promise<void>
    delete(): Promise<void>
  }
}
export type DB = { collection(path: string): Ref }

const rows = <T>(s: QuerySnap) =>
  s.docs.map((d) => ({ ...d.data(), id: d.id }) as T)

const message = (e: DbError) =>
  e.code === "quota_exceeded"
    ? "O banco do app está cheio. Esvazie a lixeira ou exclua projetos antigos."
    : e.code === "revoked" || e.code === "not_granted"
      ? "O app perdeu o acesso ao banco. Recarregue a página."
      : e.message || "Erro ao acessar o banco."

// "unavailable" é passageiro: tenta de novo uma vez, depois de uma pausa curta e aleatória.
async function retry(fn: () => Promise<void>) {
  try {
    await fn()
  } catch (e) {
    if ((e as DbError)?.code !== "unavailable")
      throw new Error(message(e as DbError))
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 500))
    await fn().catch((e2: DbError) => {
      throw new Error(message(e2))
    })
  }
}

export function artifactRepo(db: DB): Repo {
  return {
    kind: "artifact",

    watchProjects(next, fail) {
      return db.collection("projects").onSnapshot(
        (s) => next(rows<Project>(s), !s.metadata.fromCache),
        (e) => fail(message(e))
      )
    },

    watchProject(id, next, fail) {
      const got: Partial<
        Record<keyof ProjectData, { list: unknown[]; fresh: boolean }>
      > = {}
      const emit = () => {
        if (!got.profiles || !got.notes || !got.events) return
        next(
          {
            profiles: got.profiles.list as Profile[],
            notes: got.notes.list as Note[],
            events: got.events.list as ActivityEvent[],
          },
          got.profiles.fresh && got.notes.fresh && got.events.fresh
        )
      }
      const on = (key: keyof ProjectData, q: Query) =>
        q.onSnapshot(
          (s) => {
            got[key] = { list: rows(s), fresh: !s.metadata.fromCache }
            emit()
          },
          (e) => fail(message(e))
        )
      const offs = [
        on("profiles", db.collection("profiles").where("project_id", "==", id)),
        on("notes", db.collection("notes").where("project_id", "==", id)),
        on(
          "events",
          db
            .collection("events")
            .where("project_id", "==", id)
            .orderBy("at", "desc")
            .limit(EVENTS_WINDOW)
        ),
      ]
      return () => offs.forEach((off) => off())
    },

    async load(id) {
      const q = (col: string) =>
        db.collection(col).where("project_id", "==", id).get()
      const [p, n, e] = await Promise.all([
        q("profiles"),
        q("notes"),
        q("events"),
      ])
      return {
        profiles: rows<Profile>(p),
        notes: rows<Note>(n),
        events: rows<ActivityEvent>(e),
      }
    },

    patch: (col: Collection, id: string, fields: Record<string, unknown>) =>
      retry(() =>
        db
          .collection(col)
          .doc(id)
          .update(JSON.parse(JSON.stringify(fields)))
      ),

    put: (col: Collection, row: Doc) => {
      const { id, ...body } = row
      return retry(() =>
        db
          .collection(col)
          .doc(id)
          .set(JSON.parse(JSON.stringify(body)))
      )
    },

    remove: (col: Collection, id: string) =>
      retry(() => db.collection(col).doc(id).delete()),
  }
}
