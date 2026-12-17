// Só no computador: atalhos de teclado, e o backup que leva os dados de um navegador (banco) para outro.
import {
  expect,
  expectHashesWithout,
  openApp,
  openFirstProfile,
  stageTrigger,
  test,
} from "./fixtures"

test("backup: copiado num navegador e colado noutro leva a etapa junto", async ({ page, browser }) => {
  const funil = (p: typeof page, n: number) =>
    p.getByRole("navigation", { name: "Funil" }).getByRole("button", { name: new RegExp(`^Contatar\\s*${n}$`) })

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
  await openApp(page)
  await openFirstProfile(page)
  await page.keyboard.press("3")
  await page.getByRole("button", { name: "Mover", exact: true }).click()
  await expect(funil(page, 1)).toBeVisible()
  await page.goto("/#mais")
  await page.getByRole("button", { name: "Copiar backup" }).click()
  await expect(page.getByText("Backup copiado")).toBeVisible()
  const backup = await page.evaluate(() => navigator.clipboard.readText())
  expect(JSON.parse(backup).format).toBe("prospect-backup")

  // Outro navegador = outro banco, com a pesquisa de exemplo sem nenhuma etapa mudada.
  const other = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
  await other.routeWebSocket(/\?token=/, () => {})
  await openApp(other)
  await expect(funil(other, 0)).toBeVisible()
  await other.goto("/#mais")
  await other.getByRole("button", { name: "Colar backup" }).click()
  await other.getByRole("textbox", { name: "Backup colado" }).fill(backup)
  await other.getByRole("button", { name: "Importar backup" }).click()
  await expect(other.getByText(/^Backup importado/)).toBeVisible()
  await expect(funil(other, 1)).toBeVisible({ timeout: 15_000 })
  await other.context().close()
})

test("tecla de etapa foca o confirmar e Enter confirma; Ctrl+K abre a busca", async ({
  page,
  hashes,
}) => {
  await openApp(page)
  const id = await openFirstProfile(page)
  const trigger = stageTrigger(page)
  const before = (await trigger.textContent())!.trim()
  // 3 = Contatar, 2 = Shortlist (atalhos das etapas no menu).
  const [key, target] =
    before === "Contatar" ? ["2", "Shortlist"] : ["3", "Contatar"]
  const mover = page.getByRole("button", { name: "Mover", exact: true })

  await page.keyboard.press(key)
  await expect(page.getByRole("alertdialog")).toContainText(`para ${target}?`)
  await expect(mover).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(mover).toBeHidden()
  await expect(trigger).toHaveText(target)
  await expect(
    page.getByRole("button", { name: "Desfazer", exact: true })
  ).toBeVisible()

  await page.keyboard.press("Control+k")
  const search = page.getByRole("dialog", { name: "Paleta de comandos" })
  await expect(search).toBeVisible()
  await expect(page.getByPlaceholder("Buscar perfil, visão ou ação…")).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(search).toBeHidden()
  expectHashesWithout(hashes, page, id)
})
