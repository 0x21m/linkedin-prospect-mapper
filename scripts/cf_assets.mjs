// Envia os arquivos do app (assets/cloud/app/) para os assets do Worker pela API do Cloudflare, direto do disco.
// O conector do Cloudflare cria a sessão de envio; este script só usa o token dela (vale 1 hora, só para estes arquivos).
//   node cf_assets.mjs manifest                       -> imprime o manifest (caminho -> hash, tamanho)
//   node cf_assets.mjs upload <conta> <sessao.json>   -> com { jwt, buckets } da sessão, envia o que foi pedido
//                                                        e imprime o token final (vai em metadata.assets.jwt)
import { createHash } from "node:crypto"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { extname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const DIR = fileURLToPath(new URL("../assets/cloud/app/", import.meta.url))
const TYPES = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
}

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]))
const files = walk(DIR).map((file) => {
  const bytes = readFileSync(file)
  const hash = createHash("sha256").update(bytes).update(extname(file)).digest("hex").slice(0, 32)
  return { path: "/" + relative(DIR, file).replaceAll("\\", "/"), hash, size: bytes.length, file }
})

const [, , cmd, account, sessionFile] = process.argv
if (cmd === "manifest") {
  console.log(JSON.stringify(Object.fromEntries(files.map((f) => [f.path, { hash: f.hash, size: f.size }]))))
} else if (cmd === "upload" && account && sessionFile) {
  const { jwt, buckets } = JSON.parse(readFileSync(sessionFile, "utf8"))
  const byHash = new Map(files.map((f) => [f.hash, f]))
  let done = null
  for (const bucket of buckets) {
    const form = new FormData()
    for (const hash of bucket) {
      const f = byHash.get(hash)
      if (!f) throw new Error(`Hash pedido que não está em assets/cloud/app/: ${hash}`)
      form.append(hash, new File([readFileSync(f.file).toString("base64")], hash, { type: TYPES[extname(f.file)] ?? "application/octet-stream" }))
    }
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/workers/assets/upload?base64=true`, {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt}` },
      body: form,
    })
    const body = await res.json()
    if (!res.ok || !body.success) throw new Error(`Envio falhou (${res.status}): ${JSON.stringify(body.errors)}`)
    done = body.result?.jwt ?? done
  }
  console.log(done ?? "(sem token final: confira se todos os buckets foram enviados)")
} else {
  throw new Error("Uso: node cf_assets.mjs manifest | upload <conta> <sessao.json>")
}
