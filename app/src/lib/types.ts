// Formato de tabela (Postgres) desde já: na fase 2 cada tipo vira uma tabela do PGlite, na 3 do Supabase.
export type Tier = "ok" | "near"
export type Stage =
  "novo" | "shortlist" | "contatar" | "conversa" | "descartado"

export type Criteria = {
  role: string
  location: string
  sector: string
  gender: string
  pages: number
}

type Base = {
  id: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type Project = Base & {
  name: string
  criteria: Criteria
  summary: string
  archived_at: string | null
  profile_count: number
}

export type Profile = Base & {
  project_id: string
  name: string
  headline: string
  current: string
  location: string
  url: string
  page: number
  tier: Tier | null
  why: string | null
  ai_star: boolean
  // O que a pessoa edita. Uma nova importação do mesmo projeto preserva estes campos.
  stage: Stage
  star: boolean
  seen_at: string | null
}

export type Note = Base & {
  project_id: string
  profile_id: string
  text: string
}

export type Tables = { projects: Project; profiles: Profile; notes: Note }
export type TableName = keyof Tables
export type AnyRow = Tables[TableName]

// Uma ação = um evento (um documento), mesmo quando mexe em vários perfis.
// before/after guardam só os campos que mudaram; null = a linha não existia / deixou de existir.
export type Change = {
  table: TableName
  id: string
  before: Partial<AnyRow> | null
  after: Partial<AnyRow> | null
}
export type ActivityEvent = {
  id: string
  project_id: string
  profile_ids: string[]
  label: string
  changes: Change[]
  at: string
  undone: boolean
}

export type ProjectData = {
  profiles: Profile[]
  notes: Note[]
  events: ActivityEvent[]
}
