import { createClient } from "@supabase/supabase-js"
import { SUPABASE } from "../config"

/**
 * One client for the whole app.
 *
 * The anon key is public by design — it ships in this bundle. Everything that
 * must not be world-readable is enforced by row-level security in the
 * database, never by hiding this value. If a query returns rows it should
 * not, the fix belongs in a policy, not here.
 */
export const isConfigured = Boolean(SUPABASE.url && SUPABASE.anonKey)

/**
 * createClient() throws "supabaseUrl is required" at module scope if the env
 * vars are missing, and because this module is imported by the router, that
 * takes down the whole site — including the marketing page, which needs
 * nothing from Supabase. A build that forgets VITE_SUPABASE_URL should
 * degrade to "you cannot sign in", not to a blank page for every visitor.
 *
 * So fall back to a syntactically valid placeholder. Requests against it fail
 * as network errors, which the auth screens already surface, and isConfigured
 * lets anything that cares check first.
 */
const url = isConfigured ? SUPABASE.url : "https://unconfigured.invalid"
const key = isConfigured ? SUPABASE.anonKey : "unconfigured"

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // The invitation link lands on /accept with a token in the query string,
    // and Supabase's own email links carry their session in the URL hash.
    detectSessionInUrl: true,
  },
})

/** Roles as the database defines them. */
export type OrgRole = "owner" | "trainer" | "trainee"

export type Membership = {
  organisation_id: string
  user_id: string
  role: OrgRole
  status: "invited" | "active" | "removed"
}

export type Organisation = {
  id: string
  name: string
  slug: string | null
  status: "pending" | "active" | "suspended"
  verified_at: string | null
  plan: "trial" | "starter" | "pro" | "enterprise"
  trial_ends_at: string | null
  seats: number | null
  /** A reviewer sandbox filled with sample data; see app_start_demo(). */
  is_demo?: boolean
}

export type Course = {
  id: string
  name: string
  description: string | null
  eshs_module: number | null
  assessment_mode: "continuous" | "sequence" | "guidance"
  /** draft never reaches a trainee; RLS filters it out. */
  status: "draft" | "coming_soon" | "live"
  sort_order: number
  /** Kept in step with status by a trigger; prefer status. */
  is_live: boolean
}

export type TrainingSession = {
  id: string
  user_id: string
  organisation_id: string | null
  organisation_name: string | null
  course_id: string
  started_at: string
  ended_at: string
  duration_seconds: number | null
  total_compressions: number | null
  mean_bpm: number | null
  quality_score: number | null
  score: number | null
  passed: boolean | null
}

/**
 * Mirrors app_training_gate(). Every condition the database enforces, so the
 * UI can name the one that failed instead of showing a locked door.
 */
export type TrainingGate = {
  /** Staff do not train; see app_can_train. */
  is_trainee: boolean
  email_verified: boolean
  member: boolean
  org_entitled: boolean
  course_released: boolean
  can_train: boolean
}
