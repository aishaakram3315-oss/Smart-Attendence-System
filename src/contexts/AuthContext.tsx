import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export interface Profile {
  id: string
  name: string
  role: 'admin' | 'student' | string
  avatar_url?: string | null
}

interface AuthContextType {
  user: User | null
  session: Session | null
  profile: Profile | null
  loading: boolean
  signUp: (email: string, password: string, name: string, role: 'admin' | 'student') => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchProfile = useCallback(async (userId: string, user?: User) => {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId)
    if (error) {
      console.error('Error fetching profile:', error)
      setProfile(null)
      return
    }
    if (data && data.length > 0) {
      setProfile(data[0] as Profile)
    } else {
      // Profile not found, insert it
      if (user) {
        const role = (user.user_metadata?.role as 'admin' | 'student') || 'student'
        const name = user.user_metadata?.name as string || ''
        const { error: insertError } = await supabase
          .from('profiles')
          .insert([{ id: userId, name, role }])
        if (insertError) {
          console.error('Error inserting profile:', insertError)
          setProfile(null)
        } else {
          setProfile({ id: userId, name, role })
        }
      } else {
        setProfile(null)
      }
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return
    await fetchProfile(user.id, user)
  }, [user, fetchProfile])

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!mounted) return
      setSession(s)
      setUser(s?.user ?? null)
      if (s?.user) void fetchProfile(s.user.id, s.user)
      else setProfile(null)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      setUser(s?.user ?? null)
      if (s?.user) void fetchProfile(s.user.id, s.user)
      else setProfile(null)
      setLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [fetchProfile])

  const signUp = async (
    email: string,
    password: string,
    name: string,
    role: 'admin' | 'student',
  ) => {
    const { error } = await supabase.auth.signUp({ 
      email, 
      password,
      options: { data: { name, role } }
    })
    if (error) throw error
    // Profile will be created on first sign in
  }

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (data.user) await fetchProfile(data.user.id, data.user)
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setProfile(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        signUp,
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
