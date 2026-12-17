// Uma confirmação para o app inteiro: gaveta na área do polegar no celular, diálogo no computador.
// confirm() devolve true ou false; quem chama decide o que fazer.
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { Trash2Icon } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPopup,
  DrawerTitle,
} from "@/components/ui/drawer"
import { SwipeToConfirm } from "@/components/ui/swipe-to-confirm"
import { useMedia } from "@/lib/workspace"

export type ConfirmOptions = {
  title: string
  description?: ReactNode
  confirmLabel: string
  destructive?: boolean
  /** Ação sem volta: no celular pede deslizar até o fim, para não sair num toque sem querer. */
  swipe?: boolean
}
export type Confirm = (o: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<Confirm>(async () => true)
export const useConfirm = () => useContext(ConfirmContext)

type Request = ConfirmOptions & { resolve: (ok: boolean) => void }

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<Request | null>(null)
  const [open, setOpen] = useState(false)
  const current = useRef<Request | null>(null)
  const actionRef = useRef<HTMLButtonElement>(null)
  const coarse = useMedia("(pointer: coarse)")

  const confirm = useCallback<Confirm>(
    (o) =>
      new Promise<boolean>((resolve) => {
        current.current?.resolve(false) // um pedido novo cancela o anterior
        const r = { ...o, resolve }
        current.current = r
        setReq(r)
        setOpen(true)
      }),
    []
  )

  // resolve() só vale na primeira vez: fechar depois de confirmar não vira "cancelou".
  const settle = (ok: boolean) => {
    current.current?.resolve(ok)
    current.current = null
    setOpen(false)
  }

  const onOpenChange = (o: boolean) => {
    if (!o) settle(false)
  }

  let ui: ReactNode = null
  if (req && coarse) {
    ui = (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerPopup showBar>
          <DrawerHeader>
            <DrawerTitle>{req.title}</DrawerTitle>
            {req.description && (
              <DrawerDescription>{req.description}</DrawerDescription>
            )}
          </DrawerHeader>
          <DrawerFooter variant="bare" className="flex-col gap-2 sm:flex-col">
            {req.swipe ? (
              <>
                <SwipeToConfirm
                  label={req.confirmLabel}
                  doneLabel="Feito"
                  color="var(--color-destructive)"
                  icon={<Trash2Icon className="size-6" />}
                  onConfirm={() => current.current?.resolve(true)}
                  onDone={() => setTimeout(() => settle(true), 500)}
                />
                <p className="pb-1 text-center text-xs text-muted-foreground">
                  Deslize o botão até o fim para confirmar.
                </p>
              </>
            ) : (
              <Button
                size="lg"
                className="h-12 text-base"
                variant={req.destructive ? "destructive" : "default"}
                onClick={() => settle(true)}
              >
                {req.confirmLabel}
              </Button>
            )}
            <DrawerClose
              render={<Button variant="ghost" className="h-12 text-base" />}
            >
              Cancelar
            </DrawerClose>
          </DrawerFooter>
        </DrawerPopup>
      </Drawer>
    )
  } else if (req) {
    ui = (
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        {/* Foco no botão de confirmar: no teclado, Enter confirma e Esc cancela. */}
        <AlertDialogContent initialFocus={actionRef}>
          <AlertDialogHeader>
            <AlertDialogTitle>{req.title}</AlertDialogTitle>
            {req.description && (
              <AlertDialogDescription>{req.description}</AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              ref={actionRef}
              variant={req.destructive ? "destructive" : "default"}
              onClick={() => settle(true)}
            >
              {req.confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {ui}
    </ConfirmContext.Provider>
  )
}
