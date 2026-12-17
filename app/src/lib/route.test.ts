import { describe, expect, it } from "vitest"

import {
  FUNIL,
  hashOf,
  parseHash,
  replacesHistory,
  tabOf,
  TRIAGEM,
} from "@/lib/route"

describe("rotas", () => {
  it("endereço é sempre um nome simples, e o perfil nunca vai para o link", () => {
    expect(hashOf({ view: "contatar", profileId: null })).toBe("#contatar")
    expect(hashOf({ view: "contatar", profileId: "proj--ana-lima" })).toBe(
      "#perfil"
    )
    for (const v of [...TRIAGEM, ...FUNIL, "atividade", "mais", "lixeira"])
      expect(`#${v}`).toMatch(/^#[a-z0-9-]+$/)
    expect(parseHash("#shortlist")).toBe("shortlist")
    expect(parseHash("#perfil")).toBe("perfil")
  })

  it("endereço velho, desconhecido ou reservado do claude.ai cai no padrão", () => {
    expect(parseHash("#/aderentes")).toBeNull()
    expect(parseHash("#/todos/p/x")).toBeNull()
    expect(parseHash("#settings")).toBeNull()
    expect(parseHash("")).toBeNull()
  })

  it("abas e quando o histórico empilha", () => {
    expect(tabOf("especiais")).toBe("triagem")
    expect(tabOf("conversa")).toBe("funil")
    expect(tabOf("lixeira")).toBe("mais")
    const chip = { view: "aderentes" as const, profileId: null }
    expect(replacesHistory(chip, { view: "todos", profileId: null })).toBe(true)
    expect(replacesHistory(chip, { view: "shortlist", profileId: null })).toBe(
      false
    )
    expect(replacesHistory(chip, { view: "aderentes", profileId: "x" })).toBe(
      false
    )
  })
})
