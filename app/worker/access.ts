// Confere o token do Cloudflare Access (JWT RS256) com as chaves públicas do time, usando o WebCrypto do Worker.
// Sem biblioteca: o Worker fica pequeno. Regras: assinatura, emissor (o time), aud (o app) e validade.
import type { JsonWebKey } from "@cloudflare/workers-types"

export type Jwk = JsonWebKey & { kid?: string }
export type KeySource = (team: string, fresh: boolean) => Promise<Jwk[]>

const b64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))
const part = (s: string) => JSON.parse(new TextDecoder().decode(b64url(s))) as Record<string, unknown>

// Chaves do time guardadas por 1 hora; um kid desconhecido busca de novo (o Access troca as chaves de tempos em tempos).
let cache: { team: string; at: number; keys: Jwk[] } | undefined
export const accessKeys: KeySource = async (team, fresh) => {
  if (!fresh && cache?.team === team && Date.now() - cache.at < 3_600_000) return cache.keys
  const res = await fetch(`${team}/cdn-cgi/access/certs`)
  const { keys } = (await res.json()) as { keys: Jwk[] }
  cache = { team, at: Date.now(), keys }
  return keys
}

export async function verifyAccess(
  token: string,
  team: string,
  aud: string,
  keys: KeySource = accessKeys
): Promise<boolean> {
  try {
    const [h, p, s, extra] = token.split(".")
    if (!h || !p || !s || extra !== undefined) return false
    const header = part(h)
    const claims = part(p)
    const now = Date.now() / 1000
    const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
    if (header.alg !== "RS256" || claims.iss !== team || !auds.includes(aud)) return false
    if (typeof claims.exp !== "number" || claims.exp < now) return false
    if (typeof claims.nbf === "number" && claims.nbf > now + 60) return false
    const find = async (fresh: boolean) => (await keys(team, fresh)).find((k) => k.kid === header.kid)
    const jwk = (await find(false)) ?? (await find(true))
    if (!jwk) return false
    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    )
    return await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      b64url(s),
      new TextEncoder().encode(`${h}.${p}`)
    )
  } catch {
    return false
  }
}
