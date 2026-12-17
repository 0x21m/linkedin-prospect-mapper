// A API do Worker contra um D1 falso sobre o SQLite do Node: mesmas instruções e a mesma migration.
import { readFileSync } from "node:fs"
import { DatabaseSync, type SQLInputValue } from "node:sqlite"

import type { D1Database } from "@cloudflare/workers-types"
import { describe, expect, it } from "vitest"

import { handle, type Env } from "./index.ts"

function fakeD1() {
  const sql = new DatabaseSync(":memory:")
  sql.exec(readFileSync(new URL("../migrations/0001_docs.sql", import.meta.url), "utf8"))
  const stmt = (q: string, args: SQLInputValue[] = []) => ({
    bind: (...a: SQLInputValue[]) => stmt(q, a),
    first: async (col: string) => (sql.prepare(q).get(...args) as Record<string, unknown> | undefined)?.[col],
    exec: () =>
      /^\s*select/i.test(q)
        ? { results: sql.prepare(q).all(...args) }
        : (sql.prepare(q).run(...args), { results: [] }),
  })
  return {
    prepare: (q: string) => stmt(q),
    batch: async (list: ReturnType<typeof stmt>[]) => {
      sql.exec("begin")
      try {
        const out = list.map((s) => s.exec())
        sql.exec("commit")
        return out
      } catch (e) {
        sql.exec("rollback")
        throw e
      }
    },
  } as unknown as D1Database
}

function setup(extra: Partial<Env> = {}) {
  const env: Env = { DB: fakeD1(), ...extra }
  const call = async (method: string, path: string, body?: unknown, token: string | null = "ok", host = "prospect.test") => {
    const res = await handle(
      new Request(`https://${host}${path}`, {
        method,
        headers: token ? { "cf-access-jwt-assertion": token } : {},
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      env,
      async (t) => t === "ok"
    )
    return { status: res.status, body: (await res.json()) as Record<string, unknown> }
  }
  return call
}

describe("API do Worker", () => {
  it("sem token do Access, ou com token inválido, nada passa", async () => {
    const call = setup()
    expect((await call("GET", "/api/projects", undefined, null)).status).toBe(403)
    expect((await call("GET", "/api/projects", undefined, "falso")).status).toBe(403)
    expect((await call("PUT", "/api/docs/projects/p1", { name: "x" }, null)).status).toBe(403)
  })

  it("o atalho de desenvolvimento só vale em localhost", async () => {
    const call = setup({ DEV_NO_ACCESS: "1" })
    expect((await call("GET", "/api/rev", undefined, null, "localhost")).status).toBe(200)
    expect((await call("GET", "/api/rev", undefined, null, "prospect.test")).status).toBe(403)
  })

  it("grava, lê por projeto, muda campos mantendo null, apaga; cada escrita sobe o rev", async () => {
    const call = setup()
    await call("PUT", "/api/docs/projects/p1", { name: "Projeto" })
    await call("PUT", "/api/docs/profiles/a", { project_id: "p1", stage: "novo", star: true })
    await call("PUT", "/api/docs/profiles/b", { project_id: "p2", stage: "novo" })
    await call("PUT", "/api/docs/notes/n1", { project_id: "p1", text: "oi", deleted_at: "2026-12-01" })

    const projects = await call("GET", "/api/projects")
    expect(projects.body.rows).toEqual([{ name: "Projeto", id: "p1" }])
    expect(projects.body.rev).toBe(4)

    await call("PATCH", "/api/docs/profiles/a", { stage: "shortlist" })
    await call("PATCH", "/api/docs/notes/n1", { deleted_at: null })
    const data = await call("GET", "/api/projects/p1")
    expect(data.body.profiles).toEqual([{ project_id: "p1", stage: "shortlist", star: true, id: "a" }])
    expect(data.body.notes).toEqual([{ project_id: "p1", text: "oi", deleted_at: null, id: "n1" }])

    await call("DELETE", "/api/docs/profiles/a")
    expect((await call("GET", "/api/projects/p1")).body.profiles).toEqual([])
    expect((await call("GET", "/api/rev")).body.rev).toBe(7)
  })

  it("devolve só os eventos mais recentes da janela pedida", async () => {
    const call = setup()
    for (const d of ["01", "03", "02"])
      await call("PUT", `/api/docs/events/e${d}`, { project_id: "p1", at: `2026-12-${d}T10:00:00Z` })
    const r = await call("GET", "/api/projects/p1?events=2")
    expect((r.body.events as { id: string }[]).map((e) => e.id)).toEqual(["e03", "e02"])
    const all = await call("GET", "/api/projects/p1?events=all")
    expect(all.body.events).toHaveLength(3)
  })

  it("recusa coleção desconhecida, campo estranho e corpo que não é objeto", async () => {
    const call = setup()
    expect((await call("PUT", "/api/docs/usuarios/x", { a: 1 })).status).toBe(400)
    expect((await call("PATCH", "/api/docs/profiles/a", { "a'); drop table docs; --": 1 })).status).toBe(400)
    expect((await call("PUT", "/api/docs/profiles/a", [1, 2])).status).toBe(400)
    expect((await call("GET", "/api/nada")).status).toBe(404)
  })
})
