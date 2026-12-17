// Vigias que valem para todo teste: endereço sempre simples e console sem erros.
// Os dados são pessoas reais: os testes nunca escrevem nome, cargo ou link; acham tudo por papel e estrutura.
import { test as base, expect, type Page } from "@playwright/test"

export { expect }

// Formato que o artefato do Claude aceita: #nome, sem barra (com #/caminho ele parou de abrir).
const SIMPLE_HASH = /^#[a-z0-9-]*$/

export const test = base.extend<{ hashes: string[]; guard: void }>({
  // Todo endereço que a página teve, inclusive trocas só de hash.
  hashes: async ({ page }, provide) => {
    const seen: string[] = []
    page.on("framenavigated", (f) => {
      if (f === page.mainFrame()) seen.push(new URL(f.url()).hash)
    })
    await provide(seen)
  },
  guard: [
    async ({ page, hashes }, provide) => {
      // Canal de recarga do Vite fica mudo: arquivo salvo no meio de um teste (outras sessões editando)
      // trocava o código em pleno fluxo e chamava createRoot() de novo. Cada página vê o código de quando abriu.
      await page.routeWebSocket(/\?token=/, () => {})
      const errors: string[] = []
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text())
      })
      page.on("pageerror", (e) => errors.push(e.message))
      await provide()
      expect(errors, "erros no console").toEqual([])
      // Sem hash nenhum é o endereço de entrada ("/"), antes do app escolher a tela.
      for (const h of hashes.filter(Boolean))
        expect(h, "endereço simples").toMatch(SIMPLE_HASH)
    },
    { auto: true },
  ],
})

// Primeira carga: cada contexto novo inicia o PGlite e importa a pesquisa (~3 s sozinho, ~9 s com 8 em paralelo).
export const LOAD = { timeout: 30_000 }

// Abre o app e espera a lista de perfis da pesquisa de exemplo.
export async function openApp(page: Page) {
  await page.goto("/")
  await expect(rows(page).first()).toBeVisible(LOAD)
  // Abrir nunca escreve no endereço: no artefato o Claude também mexe no hash, e isso o impedia de abrir.
  expect(new URL(page.url()).hash, "abrir não escreve no endereço").toBe("")
}

export const rows = (page: Page) =>
  page.getByRole("list", { name: "Perfis" }).getByRole("listitem")

// Abre o primeiro perfil da lista; devolve o id (só para conferir que ele nunca vai para o endereço).
export async function openFirstProfile(page: Page) {
  const row = rows(page).first()
  const id = await row.getAttribute("data-profile-id")
  expect(id).toBeTruthy()
  // A linha tem um só botão, o de abrir (a caixa de seleção do computador tem papel de checkbox).
  await row.getByRole("button").click()
  await expect(page).toHaveURL(/#perfil$/)
  return id!
}

// O nome do perfil aberto, lido da tela na hora (nunca escrito no teste).
export const profileHeading = (page: Page) =>
  page.getByRole("heading", { level: 2 }).first()

const STAGE = /^(Novo|Shortlist|Contatar|Em conversa|Descartado)$/

// Botão que abre o menu de etapas do perfil aberto (o nome dele é a etapa atual).
export const stageTrigger = (page: Page) =>
  page
    .getByRole("button", { name: STAGE })
    .and(page.locator("[aria-haspopup]"))

export const expectHashesWithout = (hashes: string[], page: Page, id: string) => {
  for (const h of [...hashes, new URL(page.url()).hash])
    expect(h, "o id do perfil nunca vai para o endereço").not.toContain(id)
}
