// Estado da tela (rota, busca, ordem, seleção) e as listas derivadas dele.
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { inView, norm, STAGES, VIEWS, type View } from "@/lib/core"
import { useData } from "@/lib/data"
import {
  DEFAULT_ROUTE,
  hashOf,
  parseHash,
  replacesHistory,
  type Route,
} from "@/lib/route"
import type { Note, Profile } from "@/lib/types"

const routeKey = (projectId: string) => `prospect-app:route:${projectId}`
// Onde você parou em cada projeto, guardado só neste aparelho (o perfil aberto não vai para o link).
function savedRoute(projectId?: string): Route | null {
  try {
    const r = JSON.parse(
      (projectId && localStorage.getItem(routeKey(projectId))) || "null"
    ) as Route | null
    const v = r && parseHash(`#${r.view}`)
    return v && v !== "perfil"
      ? { view: v, profileId: typeof r.profileId === "string" ? r.profileId : null }
      : null
  } catch {
    return null
  }
}

// Ao abrir: a tela do link (#nome), senão onde você parou, senão Aderentes.
function startRoute(projectId?: string): Route {
  const h = parseHash(location.hash)
  if (h && h !== "perfil") return { view: h, profileId: null }
  return savedRoute(projectId) ?? DEFAULT_ROUTE
}

// Navega só pelo hash (o artefato do Claude acompanha #nome; pushState não). Só quando você navega:
// o Claude também mexe no hash do artefato, e escrever nele ao abrir fazia o artefato não abrir.
function setHash(hash: string, replace: boolean) {
  if (location.hash === hash) return
  try {
    if (replace) location.replace(hash)
    else location.hash = hash
  } catch {
    // navegador sem histórico: só troca a tela
  }
}

export type Sort = "page" | "name" | "notes" | "recent"

export function useMedia(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const on = () => setMatch(m.matches)
    m.addEventListener("change", on)
    return () => m.removeEventListener("change", on)
  }, [query])
  return match
}

export function useWorkspace() {
  const { data, project } = useData()
  const [route, setRouteState] = useState<Route>(() => startRoute(project?.id))
  const routeRef = useRef(route)
  // A lista que o endereço de entrada (sem hash) mostra ao voltar até ele.
  const start = useRef<Route>({ view: route.view, profileId: null })
  // Telas que esta página empilhou: o "voltar" do app só usa o histórico quando sabe que volta para uma delas
  // (numa entrada que não é nossa, history.back() poderia sair do artefato).
  const stack = useRef<string[]>([])
  const lastProfile = useRef<string | null>(route.profileId)
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<Sort>("page")
  const [cityOnly, setCityOnly] = useState(false)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const view = route.view
  const selectedId = route.profileId

  const city = project?.criteria.location.split(",")[0].trim() ?? ""

  const go = useCallback((to: Route, opts: { replace?: boolean } = {}) => {
    const from = routeRef.current
    if (from.view === to.view && from.profileId === to.profileId) return
    const replace = opts.replace ?? replacesHistory(from, to)
    if (to.profileId) lastProfile.current = to.profileId
    routeRef.current = to
    setRouteState(to)
    if (!replace && hashOf(to) !== hashOf(from)) stack.current.push(hashOf(from))
    setHash(hashOf(to), replace)
  }, [])

  // Voltar/avançar do sistema (ou o Claude trocando o hash) só mudam a tela: aqui nunca se escreve no endereço.
  useEffect(() => {
    const onNav = () => {
      const cur = routeRef.current
      const h = parseHash(location.hash)
      const r: Route =
        h === "perfil"
          ? { view: cur.view, profileId: lastProfile.current }
          : h
            ? { view: h, profileId: null }
            : start.current
      if (r.view === cur.view && r.profileId === cur.profileId) return // eco da nossa própria navegação
      if (stack.current.at(-1) === hashOf(r)) stack.current.pop()
      else stack.current = []
      routeRef.current = r
      setRouteState(r)
    }
    addEventListener("popstate", onNav)
    addEventListener("hashchange", onNav)
    return () => {
      removeEventListener("popstate", onNav)
      removeEventListener("hashchange", onNav)
    }
  }, [])

  // Troca de projeto: volta ao lugar onde você parou nele.
  const shownFor = useRef(project?.id)
  useEffect(() => {
    if (!project || shownFor.current === project.id) return
    const opening = shownFor.current === undefined
    shownFor.current = project.id
    setChecked(new Set())
    setQuery("")
    setCityOnly(false)
    stack.current = []
    if (opening) {
      // O projeto chegou do banco depois da primeira tela: só agora dá para ler onde você parou nele.
      const r = startRoute(project.id)
      start.current = { view: r.view, profileId: null }
      lastProfile.current = r.profileId
      routeRef.current = r
      setRouteState(r)
      return
    }
    go(savedRoute(project.id) ?? DEFAULT_ROUTE, { replace: true })
  }, [project, go])

  useEffect(() => {
    if (!project) return
    try {
      localStorage.setItem(routeKey(project.id), JSON.stringify(route))
    } catch {
      // sem armazenamento: só não lembra o lugar
    }
  }, [route, project])

  const notesBy = useMemo(() => {
    const m = new Map<string, Note[]>()
    for (const n of data.notes)
      if (!n.deleted_at)
        m.set(n.profile_id, [...(m.get(n.profile_id) ?? []), n])
    for (const list of m.values())
      list.sort((a, b) => a.created_at.localeCompare(b.created_at))
    return m
  }, [data.notes])

  const counts = useMemo(() => {
    const c = {} as Record<View, number>
    for (const v of [...VIEWS.map((x) => x.id), "lixeira" as View])
      c[v] = data.profiles.filter((p) => inView(p, v)).length
    c.lixeira += data.notes.filter((n) => n.deleted_at).length
    return c
  }, [data.profiles, data.notes])

  const rows = useMemo(() => {
    const q = norm(query.trim())
    const fit = (p: Profile) =>
      p.star ? 0 : p.tier === "ok" ? 1 : p.tier === "near" ? 2 : 3
    return data.profiles
      .filter(
        (p) =>
          inView(p, view) &&
          (!cityOnly ||
            p.location.toLowerCase().includes(city.toLowerCase())) &&
          (!q ||
            norm([p.name, p.headline, p.current, p.location].join(" ")).includes(
              q
            ))
      )
      .sort((a, b) => {
        if (sort === "name") return a.name.localeCompare(b.name, "pt-BR")
        if (sort === "notes")
          return (
            (notesBy.get(b.id)?.length ?? 0) -
              (notesBy.get(a.id)?.length ?? 0) || a.page - b.page
          )
        if (sort === "recent") return b.updated_at.localeCompare(a.updated_at)
        return (
          (view === "aderentes" ? fit(a) - fit(b) : 0) ||
          a.page - b.page ||
          a.name.localeCompare(b.name)
        )
      })
  }, [data.profiles, view, cityOnly, city, query, sort, notesBy])

  const selected = data.profiles.find((p) => p.id === selectedId) ?? null

  // No computador o perfil aberto continua na tela ao trocar de visão, se faz parte dela.
  const wide = useMedia("(min-width: 1024px)")
  const setView = useCallback(
    (v: View) => {
      const open = data.profiles.find((p) => p.id === routeRef.current.profileId)
      go({ view: v, profileId: wide && open && inView(open, v) ? open.id : null })
      setChecked(new Set())
    },
    [go, wide, data.profiles]
  )

  // replace: no computador, j/k trocam o perfil sem encher o histórico.
  const openProfile = useCallback(
    (id: string, opts: { replace?: boolean } = {}) =>
      go({ view: routeRef.current.view, profileId: id }, opts),
    [go]
  )

  // Voltar do app: usa o histórico quando a tela foi empilhada aqui; senão troca a tela no lugar.
  const back = useCallback(
    (fallback: Route) => {
      if (stack.current.at(-1) === hashOf(fallback)) history.back()
      else go(fallback, { replace: true })
    },
    [go]
  )
  const closeProfile = useCallback(
    () => back({ view: routeRef.current.view, profileId: null }),
    [back]
  )

  const toggleCheck = useCallback((id: string) => {
    setChecked((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }, [])

  return {
    view,
    setView,
    query,
    setQuery,
    sort,
    setSort,
    city,
    cityOnly,
    setCityOnly,
    selectedId,
    openProfile,
    closeProfile,
    back,
    selected,
    checked,
    setChecked,
    toggleCheck,
    checkedRows: data.profiles.filter((p) => checked.has(p.id)),
    rows,
    counts,
    notesBy,
    stages: STAGES,
  }
}

export type Workspace = ReturnType<typeof useWorkspace>
