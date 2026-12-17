// Relê e entrega a cada aviso em `subs`. Avisos em rajada (lixeira com 200 perfis) viram uma releitura a mais, não 200.
export function watcher(
  subs: Set<() => void>,
  message: (e: unknown) => string
) {
  return function watch<T>(
    read: () => Promise<T>,
    next: (v: T, fresh: boolean) => void,
    fail: (msg: string) => void
  ) {
    let running = false
    let again = false
    let off = false
    const run = async () => {
      if (running) return void (again = true)
      running = true
      do {
        again = false
        try {
          const v = await read()
          if (!off) next(v, true)
        } catch (e) {
          if (!off) fail(message(e))
        }
      } while (again && !off)
      running = false
    }
    subs.add(run)
    void run()
    return () => {
      off = true
      subs.delete(run)
    }
  }
}
