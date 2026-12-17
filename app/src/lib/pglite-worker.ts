// Worker do banco local (ver openPglite em repo-pglite.ts). Só a aba líder chega a abrir o IndexedDB.
import { PGlite } from "@electric-sql/pglite"
import { worker } from "@electric-sql/pglite/worker"

void worker({
  init: () =>
    PGlite.create("idb://prospect").catch((e: unknown) => {
      // Sem isto a aba só esperaria: avisa para ela cair no localStorage.
      postMessage({ type: "prospect-failed", message: String(e) })
      throw e
    }),
})
