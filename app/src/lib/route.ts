// Endereço da tela como nome simples (#shortlist): o único formato que o artefato do Claude aceita no link.
// Perfil aberto vira #perfil; qual perfil fica só na memória da página, para o nome da pessoa nunca ir para link ou histórico.
import type { View } from "@/lib/core"

export type Tab = "triagem" | "funil" | "atividade" | "mais"
export type Route = { view: View; profileId: string | null }

export const TRIAGEM: View[] = ["aderentes", "especiais", "nao-vistos", "todos"]
export const FUNIL: View[] = ["shortlist", "contatar", "conversa", "descartado"]
const SCREENS = new Set<View>([
  ...TRIAGEM,
  ...FUNIL,
  "atividade",
  "mais",
  "lixeira",
])

export const DEFAULT_ROUTE: Route = { view: "aderentes", profileId: null }
export const PROFILE_HASH = "#perfil"

export const tabOf = (v: View): Tab =>
  TRIAGEM.includes(v)
    ? "triagem"
    : FUNIL.includes(v)
      ? "funil"
      : v === "atividade"
        ? "atividade"
        : "mais"

export function parseHash(hash: string): View | "perfil" | null {
  const name = hash.replace(/^#/, "")
  if (name === "perfil") return "perfil"
  return SCREENS.has(name as View) ? (name as View) : null
}

export const hashOf = (r: Route) => (r.profileId ? PROFILE_HASH : `#${r.view}`)

// Trocar de chip dentro de Triagem ou Funil não empilha: o voltar sai da aba, não refaz cada filtro.
export const replacesHistory = (from: Route, to: Route) =>
  !from.profileId &&
  !to.profileId &&
  tabOf(from.view) === tabOf(to.view) &&
  (tabOf(to.view) === "triagem" || tabOf(to.view) === "funil")
