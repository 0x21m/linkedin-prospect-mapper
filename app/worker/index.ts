// API do app no Cloudflare: documentos JSON numa tabela do D1, atrás do Cloudflare Access.
// O app (dist/) é entregue pelos assets do Worker; só /api/* chega aqui (run_worker_first).
import type { D1Database } from "@cloudflare/workers-types"

import { verifyAccess } from "./access.ts"

export interface Env {
  DB: D1Database
  ACCESS_TEAM?: string // https://<time>.cloudflareaccess.com
  ACCESS_AUD?: string // "Application Audience (AUD) Tag" do Access
  DEV_NO_ACCESS?: string // só no .dev.vars, para o wrangler dev em localhost
}

export type Verify = (token: string, env: Env) => Promise<boolean>

const COLS = new Set(["projects", "profiles", "notes", "events"])
const FIELD = /^[A-Za-z_][A-Za-z0-9_]*$/

// O Access já barra antes daqui; conferir o token mantém os dados fechados se ele for desligado por engano.
const accessVerify: Verify = async (token, env) =>
  !!env.ACCESS_TEAM && !!env.ACCESS_AUD && verifyAccess(token, env.ACCESS_TEAM, env.ACCESS_AUD)

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  })

type Row = Record<string, unknown>
const docs = (r: { results: Row[] }) => r.results.map((x) => JSON.parse(String(x.doc)) as Row)
const isObject = (v: unknown): v is Row => !!v && typeof v === "object" && !Array.isArray(v)

export async function handle(req: Request, env: Env, verify: Verify = accessVerify): Promise<Response> {
  const url = new URL(req.url)
  const local = env.DEV_NO_ACCESS === "1" && url.hostname === "localhost"
  if (!local) {
    const token = req.headers.get("cf-access-jwt-assertion")
    if (!token || !(await verify(token, env))) return json({ error: "Sem acesso." }, 403)
  }
  const db = env.DB
  const rev = db.prepare("select v from meta where k = 'rev'")
  const bump = db.prepare("update meta set v = v + 1 where k = 'rev'")
  try {
    const [api, kind, a, b, extra] = url.pathname.split("/").filter(Boolean).map(decodeURIComponent)
    if (api !== "api" || extra) return json({ error: "Não encontrado." }, 404)

    if (req.method === "GET" && kind === "rev" && !a) return json({ rev: await rev.first("v") })

    if (req.method === "GET" && kind === "projects" && !a) {
      const [r, rows] = await db.batch<Row>([rev, db.prepare("select doc from docs where col = 'projects'")])
      return json({ rev: r.results[0]?.v, rows: docs(rows) })
    }

    if (req.method === "GET" && kind === "projects" && a && !b) {
      // "all" (-1 no SQLite = sem limite) é para exportar ou apagar um projeto inteiro.
      const n = url.searchParams.get("events")
      const limit = n === "all" ? -1 : Math.min(Number(n) || 300, 1000)
      const by = (col: string) =>
        db.prepare("select doc from docs where col = ? and project_id = ?").bind(col, a)
      const [r, profiles, notes, events] = await db.batch<Row>([
        rev,
        by("profiles"),
        by("notes"),
        db
          .prepare(
            "select doc from docs where col = 'events' and project_id = ? order by json_extract(doc, '$.at') desc limit ?"
          )
          .bind(a, limit),
      ])
      return json({ rev: r.results[0]?.v, profiles: docs(profiles), notes: docs(notes), events: docs(events) })
    }

    if (kind === "docs" && a && b) {
      if (!COLS.has(a)) return json({ error: "Coleção desconhecida." }, 400)
      if (req.method === "DELETE") {
        await db.batch([db.prepare("delete from docs where col = ? and id = ?").bind(a, b), bump])
        return json({ ok: true })
      }
      const body: unknown = await req.json().catch(() => null)
      if (!isObject(body)) return json({ error: "Corpo inválido." }, 400)
      if (req.method === "PUT") {
        await db.batch([
          db
            .prepare(
              "insert into docs (col, id, doc) values (?, ?, ?) on conflict (col, id) do update set doc = excluded.doc"
            )
            .bind(a, b, JSON.stringify({ ...body, id: b })),
          bump,
        ])
        return json({ ok: true })
      }
      if (req.method === "PATCH") {
        // Uma instrução só: duas mudanças seguidas na mesma linha não se sobrescrevem, e null continua null.
        const keys = Object.keys(body).filter((k) => k !== "id")
        if (!keys.every((k) => FIELD.test(k))) return json({ error: "Campo inválido." }, 400)
        if (!keys.length) return json({ ok: true })
        const set = keys.map((k) => `'$.${k}', json(?)`).join(", ")
        await db.batch([
          db
            .prepare(`update docs set doc = json_set(doc, ${set}) where col = ? and id = ?`)
            .bind(...keys.map((k) => JSON.stringify(body[k])), a, b),
          bump,
        ])
        return json({ ok: true })
      }
    }
    return json({ error: "Não encontrado." }, 404)
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
}

export default { fetch: (req: Request, env: Env) => handle(req, env) }
