import { describe, expect, it, vi } from "vitest"

import { parseSkillJson } from "@/lib/core"
import { makeOps } from "@/lib/ops"
import type { Profile } from "@/lib/types"

const { profiles } = parseSkillJson(
  JSON.stringify({
    meta: { id: "proj" },
    all: [{ n: "Ana Lima", u: "https://www.linkedin.com/in/ana/" }],
  })
)
const ana = profiles[0] as Profile

describe("confirmação nas ações", () => {
  it("cancelar não grava nada; confirmar grava", async () => {
    const act = vi.fn(async () => {})
    const no = makeOps(act, async () => false)
    expect(await no.setStage([ana], "contatar")).toBe(false)
    expect(await no.trash([ana])).toBe(false)
    expect(act).not.toHaveBeenCalled()

    const confirm = vi.fn(async (_q: unknown) => true)
    const yes = makeOps(act, confirm)
    expect(await yes.setStage([ana], "descartado")).toBe(true)
    expect(confirm.mock.calls[0][0]).toMatchObject({ title: "Descartar Ana?" })
    expect(act).toHaveBeenCalledTimes(1)
  })

  it("estrela de um perfil e a Triagem rápida não perguntam", async () => {
    const act = vi.fn(async () => {})
    const confirm = vi.fn(async (_q: unknown) => false)
    const ops = makeOps(act, confirm)
    expect(await ops.setStar([ana], true)).toBe(true)
    expect(await ops.setStage([ana], "shortlist", { silent: true })).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
    expect(act).toHaveBeenCalledTimes(2)
  })
})
