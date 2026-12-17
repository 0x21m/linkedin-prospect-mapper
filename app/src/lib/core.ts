// Regras puras do app (sem React, sem banco): mudanças, desfazer, filtros, importação, exportação.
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
  TableName,
} from "@/lib/types"

export const STAGES: { id: Stage; label: string; dot: string; key: string }[] =
  [
    { id: "novo", label: "Novo", dot: "bg-muted-foreground/50", key: "1" },
    { id: "shortlist", label: "Shortlist", dot: "bg-sky-500", key: "2" },
    { id: "contatar", label: "Contatar", dot: "bg-amber-500", key: "3" },
    { id: "conversa", label: "Em conversa", dot: "bg-emerald-500", key: "4" },
    { id: "descartado", label: "Descartado", dot: "bg-rose-500", key: "5" },
  ]
export const stageOf = (id: Stage) =>
  STAGES.find((s) => s.id === id) ?? STAGES[0]

export const now = () => new Date().toISOString()
export const uid = () => crypto.randomUUID()
export const TRASH_DAYS = 30

/* ---------- Mudanças e desfazer ---------- */

// Só os campos que mudam entram na mudança: é o que o histórico mostra e o que o desfazer restaura.
export function planUpdate<T extends AnyRow>(
  table: TableName,
  row: T,
  patch: Partial<T>
): Change | null {
  const before: Partial<T> = {}
  const after: Partial<T> = {}
  for (const k of Object.keys(patch) as (keyof T)[]) {
    if (JSON.stringify(row[k]) !== JSON.stringify(patch[k])) {
      before[k] = row[k]
      after[k] = patch[k] as T[keyof T]
    }
  }
  return Object.keys(after).length ? { table, id: row.id, before, after } : null
}

export const planInsert = (table: TableName, row: AnyRow): Change => ({
  table,
  id: row.id,
  before: null,
  after: row,
})

export const invert = (changes: Change[]): Change[] =>
  changes.map((c) => ({ ...c, before: c.after, after: c.before })).reverse()

// Linha resultante de aplicar uma mudança sobre a linha atual (null = apagar).
export function materialize(
  c: Change,
  current: AnyRow | undefined,
  at: string
): AnyRow | null {
  if (c.after === null) return null
  if (c.before === null) return c.after as AnyRow
  if (!current) return null
  return { ...current, ...c.after, updated_at: at } as AnyRow
}

export type RowSet = { [K in TableName]: AnyRow[] }

export function applyChanges(
  set: RowSet,
  changes: Change[],
  at: string
): RowSet {
  const out = {
    projects: [...set.projects],
    profiles: [...set.profiles],
    notes: [...set.notes],
  }
  for (const c of changes) {
    const list = out[c.table]
    const i = list.findIndex((r) => r.id === c.id)
    const row = materialize(c, list[i], at)
    if (row === null) {
      if (i >= 0) list.splice(i, 1)
    } else if (i >= 0) list[i] = row
    else list.push(row)
  }
  return out
}

// Só dá para desfazer se as linhas tocadas ainda existem (nada foi excluído para sempre depois).
export const undoable = (changes: Change[], ids: Set<string>) =>
  changes.length > 0 && changes.every((c) => c.after === null || ids.has(c.id))

/* ---------- Histórico legível ---------- */

const quote = (t: string) => `“${t.length > 60 ? t.slice(0, 57) + "…" : t}”`

export function describeChange(c: Change): string {
  const b = (c.before ?? {}) as Record<string, unknown>
  const a = (c.after ?? {}) as Record<string, unknown>
  if (c.table === "notes") {
    if (c.before === null) return `Anotação: ${quote(String(a.text ?? ""))}`
    if (c.after === null) return "Anotação excluída para sempre"
    if ("deleted_at" in a)
      return a.deleted_at
        ? "Anotação enviada para a lixeira"
        : "Anotação restaurada"
    return `Anotação editada: ${quote(String(a.text ?? ""))}`
  }
  if (c.before === null)
    return c.table === "projects" ? "Projeto criado" : "Perfil importado"
  if (c.after === null) return "Excluído para sempre"
  if ("deleted_at" in a)
    return a.deleted_at ? "Enviado para a lixeira" : "Restaurado da lixeira"
  if ("stage" in a)
    return `Etapa: ${stageOf(b.stage as Stage).label} → ${stageOf(a.stage as Stage).label}`
  if ("star" in a)
    return a.star ? "Marcado como especial" : "Tirado dos especiais"
  if ("name" in a) return `Renomeado para ${quote(String(a.name))}`
  if ("archived_at" in a)
    return a.archived_at ? "Projeto arquivado" : "Projeto reativado"
  return "Atualizado"
}

/* ---------- Visões ---------- */

export type View =
  | "aderentes"
  | "especiais"
  | "nao-vistos"
  | "todos"
  | Stage
  | "lixeira"
  | "atividade"
  | "mais"

export const VIEWS: { id: View; label: string }[] = [
  { id: "aderentes", label: "Aderentes" },
  { id: "especiais", label: "Especiais" },
  { id: "nao-vistos", label: "Não vistos" },
  { id: "todos", label: "Todos" },
  ...STAGES.filter((s) => s.id !== "novo").map((s) => ({
    id: s.id as View,
    label: s.label,
  })),
]
const OTHER_LABELS: Partial<Record<View, string>> = {
  lixeira: "Lixeira",
  atividade: "Atividade",
  mais: "Mais",
}
export const viewLabel = (v: View) =>
  OTHER_LABELS[v] ?? VIEWS.find((x) => x.id === v)?.label ?? ""

// Compara sem acento e sem caixa: "luisa" acha "Luísa", como se digita no celular.
export const norm = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

export function inView(p: Profile, v: View): boolean {
  if (v === "lixeira") return !!p.deleted_at
  if (p.deleted_at) return false
  if (v === "todos") return true
  if (v === "aderentes") return !!p.tier && p.stage !== "descartado"
  if (v === "especiais") return p.star && p.stage !== "descartado"
  if (v === "nao-vistos") return !p.seen_at && p.stage !== "descartado"
  return p.stage === v
}

export const isExpired = (deletedAt: string | null, at = Date.now()) =>
  !!deletedAt && at - Date.parse(deletedAt) > TRASH_DAYS * 864e5

/* ---------- Importação (formato da skill linkedin-prospect-mapper) ---------- */

type SkillJson = {
  meta?: Partial<Criteria> & { id?: string; title?: string; summary?: string }
  fit?: { u: string; tier?: string; star?: boolean; why?: string }[]
  all: {
    n: string
    h?: string
    c?: string
    l?: string
    u: string
    pg?: number
  }[]
}

// O id do perfil vira caminho no banco: só letras, números e - _ . são aceitos.
export const safeId = (s: string) =>
  decodeURIComponent(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9_.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || uid()

const slugOf = (url: string) =>
  url.replace(/^https?:\/\/[^/]+\/in\//, "").replace(/\/.*$/, "")

export function parseSkillJson(
  text: string,
  into?: { project: Project; profiles: Profile[] }
): { project: Project; profiles: Profile[] } {
  let data: SkillJson
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error("Este arquivo não é um JSON válido.")
  }
  if (!Array.isArray(data?.all) || data.all.some((p) => !p?.u || !p?.n)) {
    throw new Error(
      'O arquivo precisa ter a lista "all" com nome (n) e link (u) de cada perfil.'
    )
  }
  if (
    data.all.some((p) => !/^https:\/\/([a-z]+\.)?linkedin\.com\//.test(p.u))
  ) {
    throw new Error(
      "Algum link de perfil não é do LinkedIn (https://…linkedin.com/)."
    )
  }
  const at = now()
  const m = data.meta ?? {}
  const projectId = into?.project.id ?? (m.id ? safeId(m.id) : `p-${uid()}`)
  const fit = new Map((data.fit ?? []).map((f) => [f.u, f]))
  const old = new Map((into?.profiles ?? []).map((p) => [p.id, p]))
  const seen = new Set<string>()
  const profiles: Profile[] = []
  for (const p of data.all) {
    const id = `${projectId}--${safeId(slugOf(p.u))}`
    if (seen.has(id)) continue
    seen.add(id)
    const f = fit.get(p.u)
    const prev = old.get(id)
    const tier = f?.tier === "ok" || f?.tier === "near" ? f.tier : null
    profiles.push({
      id,
      project_id: projectId,
      name: p.n,
      headline: p.h ?? "",
      current: p.c ?? "",
      location: p.l ?? "",
      url: p.u,
      page: p.pg ?? 0,
      tier,
      why: f?.why ?? null,
      ai_star: !!f?.star,
      stage: prev?.stage ?? "novo",
      star: prev?.star ?? !!f?.star,
      seen_at: prev?.seen_at ?? null,
      created_at: prev?.created_at ?? at,
      updated_at: at,
      deleted_at: prev?.deleted_at ?? null,
    })
  }
  const criteria: Criteria = {
    role: m.role ?? "",
    location: m.location ?? "",
    sector: m.sector ?? "",
    gender: m.gender ?? "",
    pages: m.pages ?? 0,
  }
  const project: Project = into
    ? {
        ...into.project,
        summary: m.summary ?? `${profiles.length} perfis importados.`,
        profile_count: profiles.length,
        updated_at: at,
      }
    : {
        id: projectId,
        name:
          m.title ||
          [m.role, m.location?.split(",")[0]].filter(Boolean).join(" · ") ||
          "Projeto importado",
        criteria,
        summary: m.summary ?? `${profiles.length} perfis importados.`,
        archived_at: null,
        profile_count: profiles.length,
        created_at: at,
        updated_at: at,
        deleted_at: null,
      }
  return { project, profiles }
}

// Pedido para a skill linkedin-prospect-mapper. Com lastPage, pede as páginas seguintes da mesma busca.
// O fim do pedido diz à skill onde gravar: no banco do artefato, no D1 do Cloudflare ou (localhost) num JSON
// para "Importar arquivo", já que o banco do localhost fica dentro do navegador.
export function skillPrompt(
  project: Project,
  lastPage = 0,
  where: "artifact" | "cloud" | "local" = "artifact"
) {
  const c = project.criteria
  const n = c.pages || 10
  return [
    `Mapeia ${c.role || "o cargo"}`,
    c.location && ` em ${c.location}`,
    c.sector && `, setor ${c.sector}`,
    c.gender && c.gender !== "Todos" && `, só ${c.gender.toLowerCase()}`,
    lastPage
      ? `, das páginas ${lastPage + 1} a ${lastPage + n}`
      : `, varrendo ${n} páginas`,
    where === "local"
      ? `, e me entrega o JSON do projeto “${project.name}” (id ${project.id}) para eu importar no app Prospect do computador.`
      : `, e grava o resultado no projeto “${project.name}” do app Prospect ${where === "cloud" ? "no Cloudflare" : "no artefato"} (id ${project.id}).`,
  ]
    .filter(Boolean)
    .join("")
}

// Perfis que chegaram por fora (a skill gravou no banco), e não por uma ação feita neste aparelho.
export function newArrivals(
  before: Profile[],
  after: Profile[],
  mine: Set<string>
) {
  const had = new Set(before.map((p) => p.id))
  return after.filter((p) => !had.has(p.id) && !mine.has(p.id) && !p.deleted_at)
}

/* ---------- Exportação ---------- */

const cell = (v: unknown) => {
  const s = String(v ?? "")
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(profiles: Profile[], notes: Note[]): string {
  const byProfile = new Map<string, string[]>()
  for (const n of notes)
    if (!n.deleted_at)
      byProfile.set(n.profile_id, [
        ...(byProfile.get(n.profile_id) ?? []),
        n.text,
      ])
  const head = [
    "nome",
    "cargo atual",
    "headline",
    "local",
    "etapa",
    "especial",
    "aderência",
    "análise",
    "anotações",
    "linkedin",
  ]
  const lines = profiles.map((p) =>
    [
      p.name,
      p.current,
      p.headline,
      p.location,
      stageOf(p.stage).label,
      p.star ? "sim" : "",
      p.tier === "ok" ? "aderente" : p.tier === "near" ? "checar" : "",
      p.why,
      (byProfile.get(p.id) ?? []).join(" | "),
      p.url,
    ]
      .map(cell)
      .join(",")
  )
  return [head.join(","), ...lines].join("\n")
}

/* ---------- Backup: o mesmo arquivo serve no artefato, no localhost e no Cloudflare ---------- */

export const BACKUP_FORMAT = "prospect-backup"
export type Backup = {
  format: typeof BACKUP_FORMAT
  version: 1
  exported_at: string
  project: Project
} & ProjectData

export const toBackup = (project: Project, data: ProjectData) =>
  JSON.stringify({ format: BACKUP_FORMAT, version: 1, exported_at: now(), project, ...data })

// null quando o texto não é um backup (pode ser o JSON da skill). Backup estragado ou de outro projeto: erro.
export function parseBackup(text: string): Backup | null {
  let b: Partial<Backup> | null
  try {
    b = JSON.parse(text)
  } catch {
    return null
  }
  if (b?.format !== BACKUP_FORMAT) return null
  if (b.version !== 1)
    throw new Error("Este backup é de uma versão mais nova do app. Atualize o app e tente de novo.")
  const pid = b.project?.id
  const rows = [b.profiles, b.notes, b.events]
  if (
    typeof pid !== "string" ||
    !rows.every(Array.isArray) ||
    rows.some((list) => list!.some((r) => typeof r?.id !== "string" || r.project_id !== pid))
  )
    throw new Error("O backup está incompleto ou mistura projetos diferentes.")
  return b as Backup
}

export type BackupRow =
  | { col: "projects"; row: Project }
  | { col: "profiles"; row: Profile }
  | { col: "notes"; row: Note }
  | { col: "events"; row: ActivityEvent }

// Perfil que alguém marcou (etapa, especial, lixeira). Uma cópia importada depois, sem marcação, não o apaga.
const touched = (p: Profile) => p.stage !== "novo" || p.star !== p.ai_star || !!p.deleted_at

// Junta o backup com o que já existe aqui: entra o que falta; quando os dois têm, o perfil marcado vence o intocado,
// e entre dois marcados fica o mais recente (updated_at). "Visto" nunca se perde; atividade só entra a que falta.
export function mergeBackup(b: Backup, project: Project | undefined, have: ProjectData): BackupRow[] {
  const out: BackupRow[] = []
  if (!project || b.project.updated_at > project.updated_at)
    out.push({ col: "projects", row: b.project })
  const profiles = new Map(have.profiles.map((p) => [p.id, p]))
  for (const p of b.profiles) {
    const old = profiles.get(p.id)
    const wins = !old || (touched(p) === touched(old) ? p.updated_at > old.updated_at : touched(p))
    if (wins)
      out.push({ col: "profiles", row: { ...p, seen_at: p.seen_at ?? old?.seen_at ?? null } })
    else if (!old.seen_at && p.seen_at)
      out.push({ col: "profiles", row: { ...old, seen_at: p.seen_at } })
  }
  const notes = new Map(have.notes.map((n) => [n.id, n]))
  for (const n of b.notes) {
    const old = notes.get(n.id)
    if (!old || n.updated_at > old.updated_at) out.push({ col: "notes", row: n })
  }
  const events = new Set(have.events.map((e) => e.id))
  for (const e of b.events) if (!events.has(e.id)) out.push({ col: "events", row: e })
  return out
}

export const initials = (name: string) => {
  const parts = name
    .replace(/[^\p{L}\s]/gu, "")
    .trim()
    .split(/\s+/)
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")
  ).toUpperCase()
}

export const firstName = (name: string) => name.split(" ")[0]
