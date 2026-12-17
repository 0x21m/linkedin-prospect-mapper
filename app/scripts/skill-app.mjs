// Gera o app pronto que a skill usa (pastas na raiz do pacote, ao lado do SKILL.md), a partir deste código:
//   assets/app/          app em versão artefato (banco do Claude; no computador cai no localStorage)
//   assets/cloud/app/    app em versão Cloudflare (fala com /api do Worker)
//   assets/cloud/worker.js   o Worker já empacotado (API + conferência do login do Access)
//   assets/cloud/schema.sql  as tabelas do banco D1
// Sem os arquivos do PGlite (16 MB): não são usados em nenhuma das duas versões.
import { execSync } from "node:child_process"
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"

const repo = new URL("../", import.meta.url)
const skill = new URL("../../", import.meta.url)
const skip = /^(pglite|initdb|repo-pglite|__vite-browser-external)/
const run = (cmd) => execSync(cmd, { cwd: repo, stdio: "inherit" })

function copyDist(to) {
  const dest = new URL(to, skill)
  rmSync(dest, { recursive: true, force: true })
  mkdirSync(new URL("assets/", dest), { recursive: true })
  for (const f of ["index.html", "vite.svg"]) cpSync(new URL(`dist/${f}`, repo), new URL(f, dest))
  const files = readdirSync(new URL("dist/assets/", repo)).filter((f) => !skip.test(f))
  for (const f of files) cpSync(new URL(`dist/assets/${f}`, repo), new URL(`assets/${f}`, dest))
  console.log(`${files.length + 2} arquivos em ${to}`)
}

run("npm run build")
copyDist("assets/app/")
run("npm run build:cloud")
copyDist("assets/cloud/app/")
run("npx wrangler deploy --dry-run --outdir .wrangler/out --minify")
const worker = readFileSync(new URL(".wrangler/out/index.js", repo), "utf8").replace(/\n?\/\/# sourceMappingURL=.*\s*$/, "\n")
writeFileSync(new URL("assets/cloud/worker.js", skill), worker)
writeFileSync(
  new URL("assets/cloud/schema.sql", skill),
  readFileSync(new URL("migrations/0001_docs.sql", repo), "utf8") +
    "\n-- Registro para o \"wrangler d1 migrations\" saber que esta já foi aplicada.\n" +
    "create table if not exists d1_migrations (id integer primary key autoincrement, name text unique, applied_at timestamp default current_timestamp not null);\n" +
    "insert or ignore into d1_migrations (name) values ('0001_docs.sql');\n"
)
console.log("worker.js e schema.sql em assets/cloud/")
