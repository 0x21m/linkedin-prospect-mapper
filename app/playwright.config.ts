// Testes de ponta a ponta (npm run test:e2e) no Edge que já vem no Windows: celular e computador.
// Cada teste abre um contexto limpo; em desenvolvimento o app carrega sozinho a pesquisa de exemplo de dev-data/.
import { defineConfig, devices } from "@playwright/test"

const URL = "http://localhost:5173"

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  timeout: 60_000, // duas cargas do PGlite (abrir e recarregar) cabem com folga
  reporter: [["list"], ["html", { open: "never" }]],
  expect: { timeout: 10_000 },
  use: {
    baseURL: URL,
    channel: "msedge",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "celular",
      testMatch: /(fluxos|celular)\.spec\.ts/,
      // iPhone 15 emulado no Edge (o perfil do aparelho pede WebKit; aqui é Chromium com toque e tela de celular).
      use: { ...devices["iPhone 15"], browserName: "chromium", channel: "msedge" },
    },
    {
      name: "computador",
      // extract-page: o script de leitura da skill, que não depende da tela; roda só aqui.
      testMatch: /(fluxos|computador|extract-page)\.spec\.ts/,
      use: { viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: { command: "npm run dev", url: URL, reuseExistingServer: true },
})
