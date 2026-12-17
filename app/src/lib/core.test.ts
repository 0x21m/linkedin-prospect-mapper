import { describe, expect, it } from "vitest"

import {
  applyChanges,
  describeChange,
  inView,
  invert,
  mergeBackup,
  newArrivals,
  norm,
  parseBackup,
  parseSkillJson,
  toBackup,
  planInsert,
  planUpdate,
  safeId,
  skillPrompt,
  undoable,
  type RowSet,
} from "@/lib/core"
import type { Change, Note, Profile } from "@/lib/types"

const json = JSON.stringify({
  meta: { id: "proj", role: "Gerente", location: "Curitiba, PR" },
  fit: [
    {
      u: "https://www.linkedin.com/in/ana/",
      tier: "ok",
      star: true,
      why: "setor ok",
    },
  ],
  all: [
    { n: "Ana", u: "https://www.linkedin.com/in/ana/", pg: 1 },
    { n: "Bia", u: "https://www.linkedin.com/in/jo%C3%A3o-b/" },
    { n: "Ana dup", u: "https://www.linkedin.com/in/ana/" },
  ],
})

describe("backup entre artefato, localhost e Cloudflare", () => {
  const { project, profiles } = parseSkillJson(json)
  const [ana, bia] = profiles as Profile[]
  const t = (h: number) => `2026-12-17T${String(h).padStart(2, "0")}:00:00.000Z`
  const note: Note = {
    id: "n1", project_id: "proj", profile_id: ana.id, text: "oi",
    created_at: t(1), updated_at: t(1), deleted_at: null,
  }

  it("ida e volta: o backup traz tudo e não confunde com o JSON da skill", () => {
    const text = toBackup(project, { profiles, notes: [note], events: [] })
    const b = parseBackup(text)!
    expect(b.profiles).toHaveLength(2)
    expect(b.notes).toEqual([note])
    expect(parseBackup(json)).toBeNull()
    expect(parseBackup("{")).toBeNull()
    expect(() => parseBackup(text.replace('"version":1', '"version":2'))).toThrow(/versão mais nova/)
    expect(() =>
      parseBackup(toBackup(project, { profiles: [{ ...ana, project_id: "outro" }], notes: [], events: [] }))
    ).toThrow(/mistura projetos/)
  })

  it("junta: entra o que falta, fica o mais recente, o visto não se perde", () => {
    const here = { ...ana, stage: "contatar" as const, updated_at: t(5), seen_at: null }
    const there = { ...ana, stage: "shortlist" as const, updated_at: t(3), seen_at: t(2) }
    const b = parseBackup(
      toBackup({ ...project, updated_at: t(9) }, { profiles: [there, bia], notes: [note], events: [] })
    )!
    const rows = mergeBackup(b, { ...project, updated_at: t(1) }, { profiles: [here], notes: [], events: [] })
    expect(rows.map((r) => `${r.col}:${r.row.id}`)).toEqual([
      "projects:proj",
      `profiles:${ana.id}`,
      `profiles:${bia.id}`,
      "notes:n1",
    ])
    // A etapa daqui é mais recente e fica; só o visto vem do backup.
    expect(rows[1].row).toMatchObject({ stage: "contatar", seen_at: t(2) })
    // Importar de novo o mesmo backup sobre o resultado não muda nada.
    const after = { profiles: [{ ...here, seen_at: t(2) }, bia], notes: [note], events: [] }
    expect(mergeBackup(b, { ...project, updated_at: t(9) }, after)).toEqual([])
  })

  it("uma cópia importada depois, sem marcação, não apaga a etapa que veio no backup", () => {
    const marked = { ...ana, stage: "contatar" as const, updated_at: t(3) }
    const freshCopy = { ...ana, updated_at: t(8) }
    const b = parseBackup(toBackup(project, { profiles: [marked], notes: [], events: [] }))!
    const rows = mergeBackup(b, project, { profiles: [freshCopy], notes: [], events: [] })
    expect(rows.find((r) => r.col === "profiles")?.row).toMatchObject({ stage: "contatar" })
  })
})

describe("importação", () => {
  it("monta projeto e perfis com ids seguros e sem duplicatas", () => {
    const { project, profiles } = parseSkillJson(json)
    expect(project.id).toBe("proj")
    expect(project.name).toBe("Gerente · Curitiba")
    expect(profiles.map((p) => p.id)).toEqual(["proj--ana", "proj--joao-b"])
    expect(profiles[0]).toMatchObject({
      tier: "ok",
      star: true,
      ai_star: true,
      stage: "novo",
    })
  })

  it("reimportar preserva etapa, estrela e lixeira", () => {
    const first = parseSkillJson(json)
    const edited = first.profiles.map((p) =>
      p.id === "proj--ana"
        ? { ...p, stage: "contatar" as const, star: false }
        : p
    )
    const again = parseSkillJson(json, {
      project: first.project,
      profiles: edited,
    })
    expect(again.profiles[0]).toMatchObject({ stage: "contatar", star: false })
  })

  it("recusa JSON inválido e links de fora do LinkedIn", () => {
    expect(() => parseSkillJson("{")).toThrow(/JSON válido/)
    expect(() =>
      parseSkillJson(
        JSON.stringify({ all: [{ n: "x", u: "https://evil.com/in/x" }] })
      )
    ).toThrow(/LinkedIn/)
    expect(safeId("jo%C3%A3o/../x")).toBe("joao-..-x")
  })
})

describe("mudanças e desfazer", () => {
  const { profiles } = parseSkillJson(json)
  const set: RowSet = { projects: [], profiles, notes: [] }
  const ana = profiles[0] as Profile

  it("só registra campos que mudaram", () => {
    expect(planUpdate("profiles", ana, { stage: "novo" })).toBeNull()
    expect(
      planUpdate("profiles", ana, { stage: "shortlist", star: true })
    ).toEqual({
      table: "profiles",
      id: ana.id,
      before: { stage: "novo" },
      after: { stage: "shortlist" },
    })
  })

  it("desfazer volta exatamente ao estado anterior, inclusive inserções", () => {
    const note: Note = {
      id: "n1",
      project_id: "proj",
      profile_id: ana.id,
      text: "oi",
      created_at: "t",
      updated_at: "t",
      deleted_at: null,
    }
    const changes = [
      planUpdate("profiles", ana, {
        stage: "descartado",
        deleted_at: "2026-01-01",
      })!,
      planInsert("notes", note),
    ] as Change[]
    const done = applyChanges(set, changes, "t2")
    expect(done.notes).toHaveLength(1)
    expect(inView(done.profiles[0] as Profile, "lixeira")).toBe(true)
    const undone = applyChanges(done, invert(changes), "t3")
    expect(undone.notes).toHaveLength(0)
    const back = undone.profiles[0] as Profile
    expect({ stage: back.stage, deleted_at: back.deleted_at }).toEqual({
      stage: "novo",
      deleted_at: null,
    })
    expect(describeChange(changes[0])).toBe("Enviado para a lixeira")
    expect(undoable(changes, new Set([ana.id, "n1"]))).toBe(true)
    expect(undoable(changes, new Set([ana.id]))).toBe(false) // anotação já excluída para sempre
  })
})

describe("busca, pedido da skill e chegadas", () => {
  it("busca ignora acento e caixa", () => {
    expect(norm("Luísa · Comunicação").includes(norm("luisa"))).toBe(true)
    expect(norm("Gerente de comunicação").includes(norm("COMUNICACAO"))).toBe(
      true
    )
  })

  it("pedido sem localização não leva texto de exemplo, e pede as próximas páginas", () => {
    const { project } = parseSkillJson(json)
    const p = {
      ...project,
      criteria: { ...project.criteria, location: "", pages: 10 },
    }
    expect(skillPrompt(p)).toBe(
      "Mapeia Gerente, varrendo 10 páginas, e grava o resultado no projeto “Gerente · Curitiba” do app Prospect no artefato (id proj)."
    )
    expect(skillPrompt(project, 20)).toContain(
      "Mapeia Gerente em Curitiba, PR, das páginas 21 a 30,"
    )
    // Cada forma do app pede o destino certo: a skill grava no artefato ou no Cloudflare; o localhost recebe um JSON.
    expect(skillPrompt(p, 0, "cloud")).toContain("do app Prospect no Cloudflare (id proj)")
    const local = skillPrompt(p, 0, "local")
    expect(local).toContain("me entrega o JSON do projeto “Gerente · Curitiba” (id proj)")
    expect(local).not.toContain("grava o resultado")
  })

  it("chegadas: só perfis novos que não vieram deste aparelho", () => {
    const { profiles } = parseSkillJson(json)
    const [ana, bia] = profiles as Profile[]
    expect(newArrivals([ana], [ana, bia], new Set()).map((p) => p.id)).toEqual(
      [bia.id]
    )
    expect(newArrivals([ana], [ana, bia], new Set([bia.id]))).toEqual([])
  })
})
