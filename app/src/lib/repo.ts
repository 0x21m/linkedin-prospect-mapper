// Único ponto de acesso a dados. Build do Cloudflare (npm run build:cloud): API do Worker com o banco D1.
// Dentro do Claude: banco do artefato. Fora dos dois: PGlite neste navegador (cai no localStorage se ele não abrir).
import { artifactRepo, type DB } from "@/lib/repo-artifact"
import { cloudRepo } from "@/lib/repo-cloud"
import { localRepo } from "@/lib/repo-local"
import type {
  ActivityEvent,
  AnyRow,
  Project,
  ProjectData,
  TableName,
} from "@/lib/types"

export type Collection = TableName | "events"
export type Doc = AnyRow | ActivityEvent

export interface Repo {
  kind: "artifact" | "local" | "cloud"
  watchProjects(
    next: (rows: Project[], fresh: boolean) => void,
    fail: (msg: string) => void
  ): () => void
  watchProject(
    id: string,
    next: (data: ProjectData, fresh: boolean) => void,
    fail: (msg: string) => void
  ): () => void
  load(projectId: string): Promise<ProjectData>
  put(col: Collection, row: Doc): Promise<void>
  // Grava só os campos que mudaram: duas ações seguidas na mesma linha não se sobrescrevem.
  patch(
    col: Collection,
    id: string,
    fields: Record<string, unknown>
  ): Promise<void>
  remove(col: Collection, id: string): Promise<void>
}

export const EVENTS_WINDOW = 300

type ClaudeRuntime = { use?: (name: string) => Promise<unknown> }

export async function connect(): Promise<Repo> {
  if (import.meta.env.VITE_BACKEND === "cloud") return cloudRepo()
  const claude = (window as unknown as { claude?: ClaudeRuntime }).claude
  if (!claude?.use) {
    try {
      // import() dinâmico: o PGlite fica num pedaço à parte, fora do código do artefato.
      const { openPglite } = await import("@/lib/repo-pglite")
      return await openPglite()
    } catch (e) {
      // shortcut: o que for gravado no localStorage enquanto o PGlite falha não volta a ser copiado
      // (a migração roda uma vez). Se acontecer na prática, copiar de novo só as linhas que faltam.
      console.warn("Banco local (PGlite) não abriu; usando o localStorage.", e)
      return localRepo()
    }
  }
  const db = await Promise.race([
    claude.use("db"),
    new Promise<null>((r) => setTimeout(() => r(null), 15000)),
  ])
  if (!db)
    throw new Error(
      "Não consegui conectar ao banco do app. Confira se você está com a sessão do Claude aberta."
    )
  return artifactRepo(db as DB)
}
