// Aba Mais: projetos, lixeira, nova varredura da skill, aparência e estado da sincronização.
import { useState } from "react"
import {
  CheckIcon,
  ChevronRightIcon,
  ClipboardCopyIcon,
  ClipboardPasteIcon,
  DownloadIcon,
  FileUpIcon,
  KeyboardIcon,
  MonitorIcon,
  MoonIcon,
  Share2Icon,
  SunIcon,
  Trash2Icon,
} from "lucide-react"

import { SyncStatus } from "@/components/prospect/bits"
import { ProjectList } from "@/components/prospect/nav"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { Toggle } from "@/components/ui/toggle"
import { skillPrompt, toBackup } from "@/lib/core"
import { useData } from "@/lib/data"
import { copyText, inArtifact, share } from "@/lib/ops"
import type { Workspace } from "@/lib/workspace"

const Section = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <section className="flex flex-col gap-2">
    <h2 className="px-1 text-[11px] font-medium text-muted-foreground uppercase">
      {title}
    </h2>
    {children}
  </section>
)

const THEMES = [
  { id: "system", label: "Sistema", icon: <MonitorIcon /> },
  { id: "light", label: "Claro", icon: <SunIcon /> },
  { id: "dark", label: "Escuro", icon: <MoonIcon /> },
] as const

export function MoreView({
  ws,
  onNewProject,
  onHelp,
}: {
  ws: Workspace
  onNewProject: () => void
  onHelp?: () => void
}) {
  const { project, data, importJson, setProjectId, repoKind } = useData()
  const { theme, setTheme } = useTheme()
  const [copied, setCopied] = useState(false)
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState("")
  const backup = () => (project ? toBackup(project, data) : "")
  const importPasted = async () => {
    try {
      setProjectId(await importJson(pasted))
      setPasted("")
      setPasting(false)
    } catch (err) {
      toast.add({ type: "error", title: "Não consegui importar", description: (err as Error).message, timeout: 8000 })
    }
  }
  const lastPage = Math.max(0, ...data.profiles.map((p) => p.page || 0))
  const prompt = project ? skillPrompt(project, lastPage, repoKind ?? "artifact") : ""

  return (
    <div className="scroll-contain min-h-0 flex-1 overflow-y-auto">
      <div className="flex flex-col gap-7 px-3 pb-6">
        <Section title="Projetos">
          <ProjectList onNew={onNewProject} large />
        </Section>

        <Section title="Lixeira">
          <Button
            variant="outline"
            className="h-12 justify-start gap-3 px-3 text-base font-normal"
            onClick={() => ws.setView("lixeira")}
          >
            <Trash2Icon data-icon="inline-start" />
            Abrir a lixeira
            <span className="ml-auto text-sm text-muted-foreground tabular-nums">
              {ws.counts.lixeira || ""}
            </span>
            <ChevronRightIcon
              data-icon="inline-end"
              className="text-muted-foreground"
            />
          </Button>
        </Section>

        {project && (
          <Section title={lastPage ? "Continuar a varredura" : "Varredura"}>
            <p className="px-1 text-sm text-muted-foreground">
              Mande este pedido ao Claude. Os perfis novos aparecem em Triagem
              › Não vistos.
            </p>
            <p className="rounded-lg border bg-muted/30 p-3 text-sm text-foreground/80 select-text">
              {prompt}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="h-11"
                onClick={async () => {
                  if (await copyText(prompt)) {
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1500)
                  }
                }}
              >
                {copied ? (
                  <CheckIcon data-icon="inline-start" />
                ) : (
                  <ClipboardCopyIcon data-icon="inline-start" />
                )}
                {copied ? "Copiado" : "Copiar pedido"}
              </Button>
              <Button
                variant="outline"
                className="h-11"
                onClick={() => void share("Pedido de varredura", prompt)}
              >
                <Share2Icon data-icon="inline-start" />
                Compartilhar
              </Button>
              <Button
                variant="ghost"
                className="h-11"
                onClick={() => document.getElementById("import-json")?.click()}
              >
                <FileUpIcon data-icon="inline-start" />
                Importar JSON
              </Button>
            </div>
          </Section>
        )}

        <Section title="Levar para outro lugar">
          <p className="px-1 text-sm text-muted-foreground">
            O mesmo backup abre no artefato do Claude, no computador e no link
            do Cloudflare. Ao importar, nada daqui é apagado: entra o que falta e
            fica a versão mais recente de cada perfil.
          </p>
          <div className="flex flex-wrap gap-2">
            {project && (
              <Button
                variant="outline"
                className="h-11"
                onClick={async () =>
                  toast.add(
                    (await copyText(backup()))
                      ? { title: "Backup copiado", description: "Cole em “Colar backup” no outro lugar.", timeout: 4000 }
                      : { type: "error", title: "Não consegui copiar", description: "Este navegador bloqueou a área de transferência." }
                  )
                }
              >
                <ClipboardCopyIcon data-icon="inline-start" />
                Copiar backup
              </Button>
            )}
            {project && !inArtifact() && (
              <Button
                variant="outline"
                className="h-11"
                onClick={() => {
                  const a = document.createElement("a")
                  a.href = URL.createObjectURL(new Blob([backup()], { type: "application/json" }))
                  a.download = `prospect-${project.id}-${new Date().toLocaleDateString("sv")}.json`
                  a.click()
                  URL.revokeObjectURL(a.href)
                }}
              >
                <DownloadIcon data-icon="inline-start" />
                Baixar backup
              </Button>
            )}
            <Button
              variant="outline"
              className="h-11"
              onClick={() => document.getElementById("import-json")?.click()}
            >
              <FileUpIcon data-icon="inline-start" />
              Importar arquivo
            </Button>
            <Button
              variant="ghost"
              className="h-11"
              aria-expanded={pasting}
              onClick={() => setPasting((v) => !v)}
            >
              <ClipboardPasteIcon data-icon="inline-start" />
              Colar backup
            </Button>
          </div>
          {pasting && (
            <div className="flex flex-col gap-2">
              <Textarea
                aria-label="Backup colado"
                placeholder="Cole aqui o backup copiado no outro lugar"
                className="min-h-28 font-mono text-base lg:text-xs"
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
              />
              <Button className="h-11 self-start" disabled={!pasted.trim()} onClick={() => void importPasted()}>
                Importar backup
              </Button>
            </div>
          )}
        </Section>

        <Section title="Aparência">
          <div
            role="group"
            aria-label="Tema"
            className="grid grid-cols-3 gap-1 rounded-xl border p-1"
          >
            {THEMES.map((t) => (
              <Toggle
                key={t.id}
                pressed={theme === t.id}
                onPressedChange={() => setTheme(t.id)}
                className="h-11 gap-2"
              >
                {t.icon}
                {t.label}
              </Toggle>
            ))}
          </div>
          {onHelp && (
            <Button
              variant="ghost"
              className="h-11 justify-start gap-3 px-3 font-normal"
              onClick={onHelp}
            >
              <KeyboardIcon data-icon="inline-start" />
              Atalhos de teclado
            </Button>
          )}
        </Section>

        <SyncStatus className="px-1" />
      </div>
    </div>
  )
}
