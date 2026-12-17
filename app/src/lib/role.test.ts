import { describe, expect, it } from "vitest"

import { sameRole } from "@/lib/role"

describe("sameRole", () => {
  it("ignora preposição, acento, caixa e pontuação", () => {
    expect(
      sameRole(
        "Gerente de Marketing na Grupo Vale Fértil",
        "Gerente de Marketing no Grupo Vale Fertil"
      )
    ).toBe(true)
    expect(sameRole("Analista em ACME", "analista at Acme")).toBe(true)
    expect(sameRole("Analista @ Acme", "Analista na Acme")).toBe(true)
  })

  it("cargo diferente ou vazio não conta como repetido", () => {
    expect(sameRole("Gerente na Acme", "Gerente na Acme | MBA")).toBe(false)
    expect(sameRole("", "")).toBe(false)
    expect(sameRole("", "Gerente na Acme")).toBe(false)
  })
})
