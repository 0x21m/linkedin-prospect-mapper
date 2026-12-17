// Trava e ritmo da varredura do LinkedIn, guardados no disco: sobrevivem quando o LinkedIn derruba a sessão e
// apaga o armazenamento do navegador. Rode ANTES de abrir cada página do LinkedIn (busca ou perfil):
//   node limite.mjs abrir             espera a vez, conta a página e responde "ok: ..."; ou "PARAR: ..." (saída 2)
//   node limite.mjs parar "<motivo>"  encerra o dia (verificação, login, aviso de limite): só volta amanhã
//   node limite.mjs                   mostra o uso de hoje e do mês
// Limites: 50 páginas por dia e 200 por mês (o mês recomeça no dia 1º). Ritmo: de 1 a 2,5 min entre páginas e,
// a cada 5 a 8 páginas, uma pausa de 5 a 9 min. Assim 50 páginas levam umas 2 horas, e nenhuma espera passa
// de 9 min (cabe nos 10 min de uma chamada de terminal).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"

const DIA = 50
const MES = 200
const arquivo = process.env.PROSPECT_USO || join(homedir(), ".linkedin-prospect-mapper", "uso.json")
const hoje = new Date().toLocaleDateString("sv")
let uso = { dias: {}, proxima: 0, ate_pausa: 0 }
try {
  uso = { ...uso, ...JSON.parse(readFileSync(arquivo, "utf8").replace(/^﻿/, "")) }
} catch {
  // Sem arquivo ainda: primeiro uso neste computador.
}
const dia = uso.dias[hoje] ?? { paginas: 0 }
const doMes = Object.entries(uso.dias)
  .filter(([data]) => data.startsWith(hoje.slice(0, 7)))
  .reduce((soma, [, d]) => soma + d.paginas, 0)
const salvar = () => {
  mkdirSync(dirname(arquivo), { recursive: true })
  writeFileSync(arquivo, JSON.stringify(uso, null, 1))
}
const entre = (a, b) => a + Math.random() * (b - a)
const [, , comando, motivo] = process.argv

if (comando === "parar") {
  uso.dias[hoje] = { ...dia, parada: motivo || "encerrado a pedido" }
  salvar()
  console.log(`Dia encerrado (${uso.dias[hoje].parada}). A varredura volta amanhã.`)
} else if (comando === "abrir") {
  const bloqueio = dia.parada
    ? `o dia foi encerrado (${dia.parada}); volte amanhã`
    : dia.paginas >= DIA
      ? `limite de ${DIA} páginas por dia atingido; volte amanhã`
      : doMes >= MES
        ? `limite de ${MES} páginas no mês atingido; volte no dia 1º`
        : null
  if (bloqueio) {
    console.log(`PARAR: ${bloqueio} (hoje ${dia.paginas}/${DIA}, mês ${doMes}/${MES}).`)
    process.exit(2)
  }
  const espera = uso.proxima - Date.now()
  if (espera > 0) await new Promise((r) => setTimeout(r, espera))
  if (uso.ate_pausa <= 0) uso.ate_pausa = Math.round(entre(5, 8))
  uso.ate_pausa--
  uso.proxima = Date.now() + (uso.ate_pausa === 0 ? entre(5, 9) * 60e3 : entre(60, 150) * 1e3)
  uso.dias[hoje] = { ...dia, paginas: dia.paginas + 1 }
  salvar()
  console.log(`ok: pode abrir a página (hoje ${dia.paginas + 1}/${DIA}, mês ${doMes + 1}/${MES}).`)
} else {
  const proxima = new Date(Math.max(uso.proxima, Date.now())).toLocaleTimeString("pt-BR")
  console.log(
    `Hoje ${dia.paginas}/${DIA}, mês ${doMes}/${MES}` +
      (dia.parada ? `; dia encerrado (${dia.parada}).` : `; próxima página liberada às ${proxima}.`)
  )
}
