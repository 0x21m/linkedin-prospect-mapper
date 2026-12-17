// Fluxos que valem no celular e no computador.
import {
  expect,
  expectHashesWithout,
  LOAD,
  openApp,
  openFirstProfile,
  profileHeading,
  rows,
  stageTrigger,
  test,
} from "./fixtures"

test("perfil aberto sobrevive ao recarregar; voltar do navegador volta para a lista", async ({
  page,
  hashes,
  isMobile,
}) => {
  await openApp(page)
  const id = await openFirstProfile(page)
  const name = (await profileHeading(page).textContent())!

  await page.reload()
  await expect(profileHeading(page)).toHaveText(name, LOAD)
  await expect(page).toHaveURL(/#perfil$/)

  if (isMobile) {
    // Volta para o endereço de entrada (sem hash), que mostra a lista de onde o perfil foi aberto.
    await page.goBack()
    await expect(page).toHaveURL(/\/$/)
    await expect(rows(page).first()).toBeVisible()
    await expect(page.getByRole("heading", { level: 2, name })).toBeHidden()
  } else {
    // No computador abrir um perfil troca o endereço no lugar (j/k não enchem o histórico): a lista fica sempre ao lado.
    await expect(rows(page).first()).toBeVisible()
  }
  expectHashesWithout(hashes, page, id)
})

test("mudar a etapa pede confirmação: Cancelar não muda, confirmar muda e Desfazer devolve", async ({
  page,
  hashes,
}) => {
  await openApp(page)
  const id = await openFirstProfile(page)
  const trigger = stageTrigger(page)
  const before = (await trigger.textContent())!.trim()
  const target = before === "Contatar" ? "Shortlist" : "Contatar"
  const mover = page.getByRole("button", { name: "Mover", exact: true })
  const undo = page.getByRole("button", { name: "Desfazer", exact: true })
  const choose = async () => {
    await trigger.click()
    await page
      .getByRole("menuitemradio", { name: new RegExp(`^${target}`) })
      .click()
    await expect(page.getByText(`para ${target}?`)).toBeVisible()
  }

  await choose()
  await page.getByRole("button", { name: "Cancelar" }).click()
  await expect(mover).toBeHidden()
  await expect(trigger).toHaveText(before)
  await expect(undo).toHaveCount(0)

  await choose()
  await mover.click()
  await expect(mover).toBeHidden()
  await expect(trigger).toHaveText(target)

  await undo.click()
  await expect(trigger).toHaveText(before)
  expectHashesWithout(hashes, page, id)
})
