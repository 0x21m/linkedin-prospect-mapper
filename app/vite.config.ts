/// <reference types="vitest/config" />
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { configDefaults } from "vitest/config"

// https://vite.dev/config/
export default defineConfig({
  // O artefato do Claude só garante os arquivos da página por caminho relativo: com "/assets/..." o CSS não carregava no iPhone.
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    // Sem crossorigin o CSS é pedido como arquivo comum, sem depender de cabeçalho CORS do servidor do artefato.
    { name: "sem-crossorigin", transformIndexHtml: (html) => html.replaceAll(" crossorigin", "") },
  ],
  // e2e/ é do Playwright (npm run test:e2e), não do vitest.
  test: { exclude: [...configDefaults.exclude, "e2e/**"] },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
})
