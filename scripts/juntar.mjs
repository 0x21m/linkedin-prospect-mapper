// Junta os arquivos busca-*.json de uma varredura (um por busca, gravados no disco ao fim de cada uma) numa
// lista só, sem repetir perfil. É o "all" do JSON da skill.
// Uso: node juntar.mjs <pasta>   -> grava <pasta>/todos.json e diz quantos perfis são
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const dir = process.argv[2]
if (!dir) throw new Error("Uso: node juntar.mjs <pasta da varredura>")
const all = new Map()
const files = readdirSync(dir).filter((f) => /^busca-.*\.json$/.test(f)).sort()
for (const f of files)
  // Sem o BOM que alguns programas do Windows põem no começo do arquivo.
  for (const p of JSON.parse(readFileSync(join(dir, f), "utf8").replace(/^﻿/, "")))
    if (!all.has(p.u)) all.set(p.u, p)
writeFileSync(join(dir, "todos.json"), JSON.stringify([...all.values()]))
console.log(`${all.size} perfis de ${files.length} buscas em todos.json`)
