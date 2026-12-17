// O script de leitura da skill (../scripts/extract_page.js) em páginas falsas do LinkedIn: nada sai para a internet.
// Confere a leitura sem repetir pessoa, o texto do perfil, a trava de 50 páginas por dia e a parada na verificação.
import { readFileSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"

const script = readFileSync(new URL("../../scripts/extract_page.js", import.meta.url), "utf8")
const run = (page: Page) =>
  page.evaluate(`(async () => { ${script.replace(/resultado;\s*$/, "return resultado;")} })()`) as Promise<
    Record<string, unknown>
  >

const card = (slug: string, lines: string[]) =>
  `<div role="listitem"><a href="https://www.linkedin.com/in/${slug}?mini=1"><div>${lines[0]}</div></a>${lines
    .slice(1)
    .map((l) => `<div>${l}</div>`)
    .join("")}</div>`
const pages: Record<string, string> = {
  "/search/results/people/": `<main>${card("teste-ana-01", ["Ana Teste • 2º", "Gerente de RH", "São Paulo, SP, Brasil", "Atual: Empresa Exemplo"])}${card("teste-bruno-02", ["Bruno Teste • 3º e +", "Head de Pessoas", "Campinas, SP"])}<div role="listitem"><div>Anúncio, sem pessoa</div></div></main>`,
  "/in/teste-ana-01": "<main><h1>Ana Teste</h1><p>Gerente de RH na Empresa Exemplo</p></main>",
  "/checkpoint/challenge/1": "<main><h1>Vamos fazer uma verificação de segurança rápida</h1></main>",
}

test("extract_page.js: lê sem repetir, lê perfil, trava em 50 por dia e para na verificação", async ({ page }) => {
  await page.addInitScript(() => {
    // Sem as pausas de alguns segundos: o teste não precisa esperar.
    window.setTimeout = ((f: () => void) => (f(), 0)) as unknown as typeof window.setTimeout
  })
  await page.route("https://www.linkedin.com/**", (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: pages[new URL(route.request().url()).pathname] ?? "<main></main>" })
  )
  const busca = "https://www.linkedin.com/search/results/people/?keywords=gerente%20de%20rh&page=2"

  await page.goto(busca)
  expect(await run(page)).toEqual({ lidos: 2, novos: 2, total: 2, hoje: 1, restam: 49 })
  const salvos = await page.evaluate(() => Object.values(JSON.parse(localStorage.__prospect)))
  expect(salvos[0]).toEqual({
    n: "Ana Teste",
    h: "Gerente de RH",
    c: "Empresa Exemplo",
    l: "São Paulo, SP, Brasil",
    u: "https://www.linkedin.com/in/teste-ana-01",
    pg: 2,
    q: "gerente de rh",
  })

  // A mesma página de novo: ninguém repetido, mas a abertura conta no limite.
  await page.goto(busca)
  expect(await run(page)).toEqual({ lidos: 2, novos: 0, total: 2, hoje: 2, restam: 48 })

  await page.goto("https://www.linkedin.com/in/teste-ana-01")
  expect(await run(page)).toMatchObject({ texto: expect.stringContaining("Gerente de RH na Empresa Exemplo"), hoje: 3 })

  // Limite do dia: não lê e não conta mais nada.
  await page.evaluate(() =>
    localStorage.setItem("__prospect_dia", JSON.stringify({ data: new Date().toLocaleDateString("sv"), paginas: 50 }))
  )
  await page.goto(busca)
  expect(await run(page)).toEqual({ parar: "Limite de 50 páginas por dia atingido. Continue amanhã." })
  expect(await page.evaluate(() => JSON.parse(localStorage.__prospect_dia).paginas)).toBe(50)

  // Dia novo: o contador recomeça.
  await page.evaluate(() => localStorage.setItem("__prospect_dia", JSON.stringify({ data: "2000-01-01", paginas: 50 })))
  expect(await run(page)).toMatchObject({ hoje: 1, restam: 49 })

  await page.goto("https://www.linkedin.com/checkpoint/challenge/1")
  expect(await run(page)).toHaveProperty("parar", expect.stringContaining("verificação"))
})
