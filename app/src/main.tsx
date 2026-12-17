import { Component, StrictMode, type ReactNode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import App from "./App.tsx"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ConfirmProvider } from "@/lib/confirm"
import { DataProvider } from "@/lib/data"

// Última rede de segurança: um erro inesperado mostra como sair dele, em vez de tela vazia. Os dados já estão salvos.
class Crash extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div
        role="alert"
        className="flex h-dvh flex-col items-center justify-center gap-3 p-6 text-center"
      >
        <p className="text-lg font-semibold">Algo deu errado nesta tela</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Seus dados estão salvos. Recarregue para continuar.
        </p>
        <button
          type="button"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          onClick={() => location.reload()}
        >
          Recarregar
        </button>
        <pre className="max-w-sm text-xs whitespace-pre-wrap text-muted-foreground">
          {this.state.error.message}
        </pre>
      </div>
    )
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Crash>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster>
            <ConfirmProvider>
              <DataProvider>
                <App />
              </DataProvider>
            </ConfirmProvider>
          </Toaster>
        </TooltipProvider>
      </ThemeProvider>
    </Crash>
  </StrictMode>
)
