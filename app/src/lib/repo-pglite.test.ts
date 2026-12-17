import { PGlite } from "@electric-sql/pglite"
import { describe, expect, it } from "vitest"

import { parseSkillJson } from "@/lib/core"
import { EVENTS_WINDOW } from "@/lib/repo"
import { LOCAL_KEY } from "@/lib/repo-local"
import { MIGRATED_KEY, pgliteRepo } from "@/lib/repo-pglite"
import type { ActivityEvent, Profile, ProjectData } from "@/lib/types"

// Dados inventados.
const { project, profiles } = parseSkillJson(
  JSON.stringify({
    meta: { id: "proj-teste" },
    all: [
      { n: "Ana Exemplo", u: "https://www.linkedin.com/in/teste-ana-0001/" },
      {
        n: "Bruno Exemplo",
        u: "https://www.linkedin.com/in/teste-bruno-0002/",
      },
    ],
  })
)
const [ana, bruno] = profiles as Profile[]

const open = (db = new PGlite()) => pgliteRepo(db)

// Espera o próximo aviso que satisfaz `ok`.
function until(
  watch: (next: (d: ProjectData) => void) => () => void,
  ok: (d: ProjectData) => boolean
) {
  return new Promise<ProjectData>((resolve) => {
    let done = false
    const off = watch((d) => {
      if (done || !ok(d)) return
      done = true
      setTimeout(() => off())
      resolve(d)
    })
  })
}

const event = (i: number): ActivityEvent => ({
  id: `ev-${i}`,
  project_id: project.id,
  profile_ids: [],
  label: `ação ${i}`,
  changes: [],
  at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
  undone: false,
})

describe("repo PGlite", () => {
  it("grava e lê os perfis de um projeto", async () => {
    const repo = await open()
    await repo.put("projects", project)
    await repo.put("profiles", ana)
    await repo.put("profiles", bruno)
    const data = await repo.load(project.id)
    expect(data.profiles.map((p) => p.name).sort()).toEqual([
      "Ana Exemplo",
      "Bruno Exemplo",
    ])
  })

  it("patch grava só os campos dados: dois patches seguidos não se sobrescrevem", async () => {
    const repo = await open()
    await repo.put("profiles", ana)
    await Promise.all([
      repo.patch("profiles", ana.id, { stage: "contatar" }),
      repo.patch("profiles", ana.id, { star: true }),
    ])
    const [got] = (await repo.load(ana.project_id)).profiles
    expect(got).toMatchObject({
      name: "Ana Exemplo",
      stage: "contatar",
      star: true,
    })
  })

  it("remove apaga a linha", async () => {
    const repo = await open()
    await repo.put("profiles", ana)
    await repo.put("profiles", bruno)
    await repo.remove("profiles", ana.id)
    const data = await repo.load(project.id)
    expect(data.profiles.map((p) => p.id)).toEqual([bruno.id])
  })

  it("avisa quem observa a cada mudança, nesta aba e em outra aba", async () => {
    const db = new PGlite()
    const aqui = await open(db)
    const outra = await open(db) // outra aba usa o mesmo banco (o PGlite do líder)
    const watch = (next: (d: ProjectData) => void) =>
      aqui.watchProject(project.id, next, (m) => {
        throw new Error(m)
      })

    const nada = until(watch, (d) => d.profiles.length === 0)
    expect((await nada).profiles).toEqual([])

    const gravou = until(watch, (d) => d.profiles.length === 1)
    await aqui.put("profiles", ana)
    expect((await gravou).profiles[0].name).toBe("Ana Exemplo")

    const mudou = until(watch, (d) => d.profiles[0]?.stage === "shortlist")
    await outra.patch("profiles", ana.id, { stage: "shortlist" })
    await mudou

    const projetos = new Promise<string[]>((resolve) => {
      const off = aqui.watchProjects(
        (rows) => {
          if (!rows.length) return
          setTimeout(() => off())
          resolve(rows.map((r) => r.name))
        },
        () => {}
      )
    })
    await outra.put("projects", project)
    expect(await projetos).toEqual([project.name])
  })

  it("watchProject traz só a janela dos eventos mais novos; load traz todos", async () => {
    const repo = await open()
    for (let i = 0; i <= EVENTS_WINDOW; i++) await repo.put("events", event(i))
    const d = await until(
      (next) => repo.watchProject(project.id, next, () => {}),
      () => true
    )
    expect(d.events).toHaveLength(EVENTS_WINDOW)
    expect(d.events[0].id).toBe(`ev-${EVENTS_WINDOW}`)
    expect((await repo.load(project.id)).events).toHaveLength(EVENTS_WINDOW + 1)
  })

  it("na primeira abertura copia o localStorage e deixa a origem intacta", async () => {
    const nota = {
      id: "nota-1",
      project_id: project.id,
      profile_id: ana.id,
      text: "ligar na segunda",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
      deleted_at: null,
    }
    const antigo = JSON.stringify({
      projects: [project],
      profiles: [ana, bruno],
      notes: [nota],
      events: [event(1)],
    })
    const mem = new Map([[LOCAL_KEY, antigo]])
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
    }

    const db = new PGlite()
    const repo = await pgliteRepo(db, storage)
    const data = await repo.load(project.id)
    expect(data.profiles).toHaveLength(2)
    expect(data.notes[0].text).toBe("ligar na segunda")
    expect(data.events[0].label).toBe("ação 1")
    expect(mem.get(LOCAL_KEY)).toBe(antigo)
    expect(mem.get(MIGRATED_KEY)).toBeTruthy()

    // Abrir de novo não traz de volta o que foi apagado depois da migração.
    await repo.remove("profiles", ana.id)
    const reaberto = await pgliteRepo(db, storage)
    expect((await reaberto.load(project.id)).profiles.map((p) => p.id)).toEqual(
      [bruno.id]
    )
    expect(mem.get(LOCAL_KEY)).toBe(antigo)
  })
})
