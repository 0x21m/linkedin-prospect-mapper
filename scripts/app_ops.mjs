// Monta a gravação no app Prospect a partir do JSON da skill (mesma regra da importação do app).
// Uso: node app_ops.mjs <dados.json> <pasta-de-saída>
// Saída: project.json ({ id, data }) e profiles-N.json (até 50 ops "set" cada) para o banco do artefato,
// e d1.sql para o banco D1 do Cloudflare (só acrescenta perfis novos: o que o usuário já marcou fica).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { join } from "node:path"

const [, , input, outDir] = process.argv
if (!input || !outDir) throw new Error("Uso: node app_ops.mjs <dados.json> <pasta-de-saída>")

const data = JSON.parse(readFileSync(input, "utf8"))
if (!Array.isArray(data.all) || data.all.some((p) => !p?.u || !p?.n))
  throw new Error('O JSON precisa da lista "all" com nome (n) e link (u).')
if (data.all.some((p) => !/^https:\/\/([a-z]+\.)?linkedin\.com\//.test(p.u)))
  throw new Error("Algum link não é do LinkedIn.")

// Igual ao safeId do app: o id vira caminho no banco, só letras, números e - _ .
const safeId = (s) =>
  decodeURIComponent(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9_.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
const slugOf = (u) => u.replace(/^https?:\/\/[^/]+\/in\//, "").replace(/\/.*$/, "")

const m = data.meta ?? {}
if (!m.id) throw new Error("Falta meta.id (o id do projeto no app).")
const projectId = safeId(m.id)
const at = new Date().toISOString()
const fit = new Map((data.fit ?? []).map((f) => [f.u, f]))
const seen = new Set()
const profiles = []
for (const p of data.all) {
  const slug = safeId(slugOf(p.u))
  if (!slug) throw new Error(`Link sem perfil: ${p.u}`)
  const id = `${projectId}--${slug}`
  if (seen.has(id)) continue
  seen.add(id)
  const f = fit.get(p.u)
  profiles.push({
    op: "set",
    path: `profiles/${id}`,
    data: {
      project_id: projectId,
      name: p.n,
      headline: p.h ?? "",
      current: p.c ?? "",
      location: p.l ?? "",
      url: p.u,
      page: p.pg ?? 0,
      tier: f?.tier === "ok" || f?.tier === "near" ? f.tier : null,
      why: f?.why ?? null,
      ai_star: !!f?.star,
      stage: "novo",
      star: !!f?.star,
      seen_at: null,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    },
  })
}

mkdirSync(outDir, { recursive: true })
const project = {
  name: m.title || [m.role, m.location?.split(",")[0]].filter(Boolean).join(" · ") || "Projeto importado",
  criteria: { role: m.role ?? "", location: m.location ?? "", sector: m.sector ?? "", gender: m.gender ?? "", pages: m.pages ?? 0 },
  summary: m.summary ?? `${profiles.length} perfis importados.`,
  archived_at: null,
  profile_count: profiles.length,
  created_at: at,
  updated_at: at,
  deleted_at: null,
}
writeFileSync(join(outDir, "project.json"), JSON.stringify({ id: projectId, data: project }))
for (let i = 0; i * 50 < profiles.length; i++)
  writeFileSync(join(outDir, `profiles-${i}.json`), JSON.stringify(profiles.slice(i * 50, i * 50 + 50)))

// Cloudflare (tabela docs do app: col, id, doc JSON). Projeto novo entra inteiro; projeto que já existe
// só ganha resumo, contagem de perfis ativos e data. Perfis: "insert or ignore" não toca nos que já existem.
const q = (s) => `'${String(s).replaceAll("'", "''")}'`
const doc = (id, data) => q(JSON.stringify({ ...data, id }))
writeFileSync(
  join(outDir, "d1.sql"),
  [
    `insert or ignore into docs (col, id, doc) values ('projects', ${q(projectId)}, ${doc(projectId, project)});`,
    ...profiles.map(
      (p) => `insert or ignore into docs (col, id, doc) values ('profiles', ${q(p.path.split("/")[1])}, ${doc(p.path.split("/")[1], p.data)});`
    ),
    `update docs set doc = json_set(doc, '$.summary', ${q(project.summary)}, '$.updated_at', ${q(at)}, '$.profile_count', (select count(*) from docs where col = 'profiles' and project_id = ${q(projectId)} and json_extract(doc, '$.deleted_at') is null)) where col = 'projects' and id = ${q(projectId)};`,
    // Avisa os apps abertos (eles relêem quando este contador muda).
    `update meta set v = v + 1 where k = 'rev';`,
  ].join("\n") + "\n"
)
console.log(`${projectId}: ${profiles.length} perfis em ${Math.ceil(profiles.length / 50)} lotes, e d1.sql`)
