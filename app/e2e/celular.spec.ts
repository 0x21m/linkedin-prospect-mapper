// Só no celular: o Dock embaixo com as cinco seções.
import { expect, openApp, test } from "./fixtures"

test("Dock: as abas trocam de tela, Funil abre a Shortlist, Mais › Lixeira e volta", async ({
  page,
}) => {
  await openApp(page)
  const dock = page.getByRole("navigation", { name: "Seções" })
  // A Triagem ganha "N não vistos" no nome quando tem selo.
  const triagem = dock.getByRole("button", { name: /^Triagem/ })
  const tab = (name: string) => dock.getByRole("button", { name, exact: true })
  const title = (name: string) =>
    page.getByRole("heading", { level: 1, name, exact: true })

  await expect(triagem).toHaveAttribute("aria-current", "page")

  await tab("Funil").click()
  await expect(page).toHaveURL(/#shortlist$/)
  await expect(tab("Funil")).toHaveAttribute("aria-current", "page")
  await expect(
    page
      .getByRole("tablist", { name: "Etapas do funil" })
      .getByRole("tab", { name: /^Shortlist/ })
  ).toHaveAttribute("aria-selected", "true")

  await tab("Buscar").click()
  const search = page.getByRole("dialog", { name: "Paleta de comandos" })
  await expect(search).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(search).toBeHidden()
  await expect(page).toHaveURL(/#shortlist$/)

  await tab("Atividade").click()
  await expect(page).toHaveURL(/#atividade$/)
  await expect(title("Atividade")).toBeVisible()

  await tab("Mais").click()
  await expect(page).toHaveURL(/#mais$/)
  await expect(title("Mais")).toBeVisible()

  // Volta pelo botão do topo...
  await page.getByRole("button", { name: /^Abrir a lixeira/ }).click()
  await expect(page).toHaveURL(/#lixeira$/)
  await expect(title("Lixeira")).toBeVisible()
  await page.getByRole("banner").getByRole("button", { name: "Mais" }).click()
  await expect(page).toHaveURL(/#mais$/)
  await expect(title("Mais")).toBeVisible()

  // ...e pelo voltar do sistema.
  await page.getByRole("button", { name: /^Abrir a lixeira/ }).click()
  await expect(page).toHaveURL(/#lixeira$/)
  await page.goBack()
  await expect(page).toHaveURL(/#mais$/)
  await expect(title("Mais")).toBeVisible()

  await triagem.click()
  await expect(page).toHaveURL(/#aderentes$/)
  await expect(triagem).toHaveAttribute("aria-current", "page")
})
