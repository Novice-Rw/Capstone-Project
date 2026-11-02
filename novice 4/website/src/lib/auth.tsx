import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { Session, User } from "@supabase/supabase-js"
import { supabase, type Membership, type Organisation, type OrgRole } from "./supabase"

export type Workspace = {
  organisation: Organisation
  role: OrgRole
}

type AuthValue = {
  loading: boolean
  user: User | null
  session: Session | null
  emailVerified: boolean
  isPlatformAdmin: boolean
  workspaces: Workspace[]
  /** The organisation currently being acted in; null for a user with none. */
  activeOrg: Workspace | null
  setActiveOrgId: (id: string) => void
  /** Reloads session + role, and returns what it loaded so a caller can
   *  route on it immediately — React state is not readable synchronously. */
  refresh: () => Promise<{ isPlatformAdmin: boolean; workspaces: Workspace[] }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)
const ACTIVE_ORG_KEY = "novice_active_org"

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<Session | null>(null)
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false)
  const [activeOrgId, setActiveOrgIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_ORG_KEY)
    } catch {
      return null
    }
  })

  /**
   * Loads everything the shell needs to decide what to render. Each query is
   * filtered again by row-level security, so a failure here is a UX problem,
   * never a security one.
   */
  async function loadContext(current: Session | null) {
    if (!current) {
      setWorkspaces([])
      setIsPlatformAdmin(false)
      return { isPlatformAdmin: false, workspaces: [] as Workspace[] }
    }

    const [memberRes, adminRes] = await Promise.all([
      supabase
        .from("memberships")
        .select("organisation_id, role, status, organisations(*)")
        .eq("user_id", current.user.id)
        .eq("status", "active"),
      // Returns a row only for a platform admin; everyone else reads nothing,
      // which is the policy doing its job rather than an error.
      supabase.from("platform_admins").select("user_id").limit(1),
    ])

    const rows = (memberRes.data ?? []) as unknown as (Membership & {
      organisations: Organisation | null
    })[]

    const loaded: Workspace[] = rows
      .filter((r) => r.organisations)
      .map((r) => ({ organisation: r.organisations as Organisation, role: r.role }))
    const admin = (adminRes.data?.length ?? 0) > 0

    setWorkspaces(loaded)
    setIsPlatformAdmin(admin)
    return { isPlatformAdmin: admin, workspaces: loaded }
  }

  useEffect(() => {
    let cancelled = false

    supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled) return
      setSession(data.session)
      await loadContext(data.session)
      if (!cancelled) setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, next) => {
      setSession(next)
      await loadContext(next)
      setLoading(false)
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [])

  const activeOrg = useMemo(() => {
    if (workspaces.length === 0) return null
    return (
      workspaces.find((w) => w.organisation.id === activeOrgId) ?? workspaces[0]
    )
  }, [workspaces, activeOrgId])

  function setActiveOrgId(id: string) {
    setActiveOrgIdState(id)
    try {
      localStorage.setItem(ACTIVE_ORG_KEY, id)
    } catch {
      /* private browsing — the fallback to workspaces[0] still works */
    }
  }

  const value: AuthValue = {
    loading,
    user: session?.user ?? null,
    session,
    // Supabase exposes this on the user; the database checks the same column
    // in app_email_verified(), so the two cannot drift.
    emailVerified: Boolean(session?.user?.email_confirmed_at),
    isPlatformAdmin,
    workspaces,
    activeOrg,
    setActiveOrgId,
    refresh: async () => {
      const { data } = await supabase.auth.getSession()
      setSession(data.session)
      return await loadContext(data.session)
    },
    signOut: async () => {
      await supabase.auth.signOut()
      try {
        localStorage.removeItem(ACTIVE_ORG_KEY)
      } catch {
        /* nothing to clean up */
      }
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>")
  return ctx
}
