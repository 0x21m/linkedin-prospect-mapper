import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { Criteria } from "@/lib/types"

const GENDERS = [
  { value: "Todos", label: "Todos" },
  { value: "Mulheres", label: "Mulheres" },
  { value: "Homens", label: "Homens" },
]

// Primeiro passo da skill: delimitar o alvo. O app guarda os critérios e espera o JSON da varredura.
export function NewProjectDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (name: string, c: Criteria) => Promise<void>
}) {
  const [gender, setGender] = useState("Todos")
  const [busy, setBusy] = useState(false)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form
          className="flex flex-col gap-5"
          onSubmit={async (e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const s = (k: string) => String(f.get(k) ?? "").trim()
            const c: Criteria = {
              role: s("role"),
              location: s("location"),
              sector: s("sector"),
              gender,
              pages: Math.min(50, Math.max(1, Number(s("pages")) || 10)),
            }
            setBusy(true)
            await onCreate(
              s("name") ||
                [c.role, c.location.split(",")[0]].filter(Boolean).join(" · "),
              c
            ).finally(() => setBusy(false))
          }}
        >
          <DialogHeader>
            <DialogTitle>Novo projeto</DialogTitle>
            <DialogDescription>
              Defina o alvo antes da varredura. A skill usa estes critérios para
              filtrar e analisar.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="name">Nome do projeto</FieldLabel>
              <Input
                id="name"
                name="name"
                placeholder="Opcional: usa cargo e cidade"
                autoComplete="off"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="role">Cargo</FieldLabel>
              <Input
                id="role"
                name="role"
                placeholder="Gerente de Marketing"
                autoComplete="off"
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="location">Localização</FieldLabel>
              <Input id="location" name="location" placeholder="Curitiba, PR" />
            </Field>
            <Field>
              <FieldLabel htmlFor="sector">Setor ou especificidade</FieldLabel>
              <Input
                id="sector"
                name="sector"
                placeholder="Alimentício, bebidas contam"
              />
              <FieldDescription>
                Inclua os casos de borda que contam, para a análise ficar
                consistente.
              </FieldDescription>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel id="np-gender">Gênero</FieldLabel>
                <Select
                  items={GENDERS}
                  value={gender}
                  onValueChange={(v) => setGender(String(v))}
                >
                  <SelectTrigger className="w-full" aria-labelledby="np-gender">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {GENDERS.map((g) => (
                        <SelectItem key={g.value} value={g.value}>
                          {g.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="pages">Páginas</FieldLabel>
                <Input
                  id="pages"
                  name="pages"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={50}
                  defaultValue={10}
                />
              </Field>
            </div>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              Criar projeto
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function RenameDialog({
  open,
  onOpenChange,
  current,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  current: string
  onSave: (name: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            const name = String(
              new FormData(e.currentTarget).get("name") ?? ""
            ).trim()
            if (name && name !== current) onSave(name)
            onOpenChange(false)
          }}
        >
          <DialogHeader>
            <DialogTitle>Renomear projeto</DialogTitle>
            <DialogDescription>
              O novo nome aparece em todos os aparelhos.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="rename">Nome</FieldLabel>
              <Input
                id="rename"
                name="name"
                defaultValue={current}
                autoComplete="off"
                enterKeyHint="done"
                required
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              Cancelar
            </DialogClose>
            <Button type="submit">Salvar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
