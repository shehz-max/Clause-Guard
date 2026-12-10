'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import type { AuthUser, AuthSession } from '@supabase/supabase-js'

interface AuthContextType {
  user: AuthUser | null
  session: AuthSession | null
  isLoading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Lazily load the Supabase browser client so it stays out of the
// initial bundle for pages that do not need auth immediately.
async function loadSupabase() {
  const { createClient } = await import('@/lib/supabase/client')
  return createClient()
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [session, setSession] = useState<AuthSession | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let subscription: { unsubscribe: () => void } | undefined
    let cancelled = false

    const init = async () => {
      const supabase = await loadSupabase()
      if (cancelled) return

      const { data: { session } } = await supabase.auth.getSession()
      if (cancelled) return
      setSession(session)
      setUser(session?.user ?? null)
      setIsLoading(false)

      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        setSession(session)
        setUser(session?.user ?? null)
        setIsLoading(false)
      })
      subscription = data.subscription
    }

    // The marketing page never reads auth state, so there the Supabase
    // client loads on first interaction instead of competing with first
    // paint. App routes (dashboard, auth, contract) load it immediately,
    // and navigating to one from marketing loads it on arrival anyway.
    const isMarketing = window.location.pathname === '/'
    let started = false
    const startOnce = () => {
      if (started) return
      started = true
      cleanupListeners()
      init()
    }
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    const cleanupListeners = () => {
      events.forEach((e) => window.removeEventListener(e, startOnce))
    }
    if (isMarketing) {
      events.forEach((e) => window.addEventListener(e, startOnce, { passive: true, once: true }))
    } else {
      init()
    }

    return () => {
      cleanupListeners()
      cancelled = true
      subscription?.unsubscribe()
    }
  }, [])

  const signOut = async () => {
    const supabase = await loadSupabase()
    await supabase.auth.signOut()
    window.location.href = '/auth/login'
  }

  return (
    <AuthContext.Provider value={{ user, session, isLoading, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
