// A trava da skill (../../scripts/limite.mjs) rodando de verdade, com o contador num arquivo temporário.
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const script = fileURLToPath(new URL("../../scripts/limite.mjs", import.meta.url))
const hoje = new Date().toLocaleDateString("sv")
const contador = (uso) => {
  const arquivo = join(mkdtempSync(join(tmpdir(), "uso-")), "uso.json")
  if (uso) writeFileSync(arquivo, JSON.stringify(uso))
  return arquivo
}
const roda = (arquivo, ...args) =>
  spawnSync(process.execPath, [script, ...args], { env: { ...process.env, PROSPECT_USO: arquivo }, encoding: "utf8" })
const lido = (arquivo) => JSON.parse(readFileSync(arquivo, "utf8"))

describe("trava da varredura (limite.mjs)", () => {
  it("libera, conta no disco e marca a próxima vez de 1 a 9 minutos depois", () => {
    const arquivo = contador()
    const r = roda(arquivo, "abrir")
    expect(r.status).toBe(0)
    expect(r.stdout).toContain("hoje 1/50, mês 1/200")
    const falta = lido(arquivo).proxima - Date.now()
    expect(falta).toBeGreaterThan(55e3)
    expect(falta).toBeLessThan(9 * 60e3)
  })

  it("espera a vez antes de liberar", () => {
    const arquivo = contador({ dias: {}, proxima: Date.now() + 1500, ate_pausa: 3 })
    const antes = Date.now()
    expect(roda(arquivo, "abrir").status).toBe(0)
    expect(Date.now() - antes).toBeGreaterThanOrEqual(1400)
  })

  it("para no limite do dia e do mês, sem contar mais nada", () => {
    const doDia = contador({ dias: { [hoje]: { paginas: 50 } } })
    const r = roda(doDia, "abrir")
    expect(r.status).toBe(2)
    expect(r.stdout).toContain("PARAR: limite de 50 páginas por dia")
    expect(lido(doDia).dias[hoje].paginas).toBe(50)

    // Outro dia do mesmo mês (a chave só precisa começar pelo mês).
    const doMes = contador({ dias: { [`${hoje.slice(0, 7)}-00`]: { paginas: 200 } } })
    expect(roda(doMes, "abrir").stdout).toContain("PARAR: limite de 200 páginas no mês")

    // Mês passado não conta.
    expect(roda(contador({ dias: { "2000-01-01": { paginas: 500 } } }), "abrir").status).toBe(0)
  })

  it("depois de uma verificação, o dia fica encerrado mesmo com o navegador limpo", () => {
    const arquivo = contador({ dias: { [hoje]: { paginas: 7 } } })
    roda(arquivo, "parar", "verificação de segurança")
    const r = roda(arquivo, "abrir")
    expect(r.status).toBe(2)
    expect(r.stdout).toContain("o dia foi encerrado (verificação de segurança)")
    expect(lido(arquivo).dias[hoje].paginas).toBe(7)
  })
})
