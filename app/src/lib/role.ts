import { norm } from "@/lib/core"

// "Gerente no Grupo X" e "Gerente na Grupo X" são o mesmo cargo: compara sem acento, caixa, pontuação e no/na/em/at.
const roleKey = (s: string) =>
  norm(s)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(no|na|em|at)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()

export const sameRole = (a: string, b: string) =>
  !!roleKey(a) && roleKey(a) === roleKey(b)
