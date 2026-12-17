// O token do Access só passa com assinatura do time, emissor e aud certos e dentro da validade.
import type { webcrypto } from "node:crypto"

import { describe, expect, it } from "vitest"

import { verifyAccess, type Jwk } from "./access.ts"

const TEAM = "https://time.cloudflareaccess.com"
const AUD = "aud-do-app"
const b64url = (b: Uint8Array) => Buffer.from(b).toString("base64url")
const enc = (o: unknown) => b64url(new TextEncoder().encode(JSON.stringify(o)))

async function setup() {
  const pair = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"]
  )) as webcrypto.CryptoKeyPair
  const pub = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" } as Jwk
  const sign = async (claims: Record<string, unknown>, kid = "k1") => {
    const body = `${enc({ alg: "RS256", kid })}.${enc(claims)}`
    const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(body))
    return `${body}.${b64url(new Uint8Array(sig))}`
  }
  const keys = async () => [pub]
  const now = Math.floor(Date.now() / 1000)
  const ok = { iss: TEAM, aud: [AUD], exp: now + 600, nbf: now - 10, email: "x@y.z" }
  return { sign, keys, ok, now }
}

describe("verifyAccess", () => {
  it("aceita token assinado pelo time, para este app, dentro da validade", async () => {
    const { sign, keys, ok } = await setup()
    expect(await verifyAccess(await sign(ok), TEAM, AUD, keys)).toBe(true)
  })

  it("recusa outro app, outro time, token vencido, chave desconhecida e assinatura mexida", async () => {
    const { sign, keys, ok, now } = await setup()
    expect(await verifyAccess(await sign({ ...ok, aud: ["outro"] }), TEAM, AUD, keys)).toBe(false)
    expect(await verifyAccess(await sign({ ...ok, iss: "https://outro.cloudflareaccess.com" }), TEAM, AUD, keys)).toBe(false)
    expect(await verifyAccess(await sign({ ...ok, exp: now - 1 }), TEAM, AUD, keys)).toBe(false)
    expect(await verifyAccess(await sign(ok, "k2"), TEAM, AUD, keys)).toBe(false)
    const [h, , s] = (await sign(ok)).split(".")
    expect(await verifyAccess(`${h}.${enc({ ...ok, email: "intruso@y.z" })}.${s}`, TEAM, AUD, keys)).toBe(false)
    expect(await verifyAccess("lixo", TEAM, AUD, keys)).toBe(false)
  })
})
