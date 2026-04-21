import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { ClipboardCheck, Mail, Lock, User, ArrowRight } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { cn } from '../lib/utils'

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<'student' | 'admin'>('student')
  const [submitting, setSubmitting] = useState(false)
  const { signIn, signUp, user, profile, loading } = useAuth()

  const homeForRole = profile?.role === 'admin' ? '/admin' : '/dashboard'

  if (!loading && user && profile) {
    return <Navigate to={homeForRole} replace />
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (isLogin) {
        await signIn(email, password)
        toast.success('Welcome back')
        // Redirect happens via useEffect / Navigate when `profile` is loaded
      } else {
        await signUp(email, password, name, role)
        toast.success('Account created — you can sign in now')
        setIsLogin(true)
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Something went wrong'
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-[var(--app-bg)]">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-xl shadow-violet-500/30">
            <ClipboardCheck className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            Smart Attendance
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {isLogin ? 'Sign in to your workspace' : 'Create your organization account'}
          </p>
        </div>

        <div
          className={cn(
            'rounded-3xl border border-[var(--card-border)] bg-[var(--card-bg)] p-8 shadow-[var(--card-shadow)]',
          )}
        >
          <form className="space-y-5" onSubmit={handleSubmit}>
            {!isLogin && (
              <>
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                    <User className="h-3.5 w-3.5" />
                    Full name
                  </span>
                  <input
                    type="text"
                    required={!isLogin}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-4 py-3 text-sm text-[var(--foreground)] outline-none ring-violet-500/0 transition-shadow focus:ring-2 focus:ring-violet-500/30"
                    placeholder="Jane Doe"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                    Role
                  </span>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'student' | 'admin')}
                    className="w-full rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:ring-2 focus:ring-violet-500/30"
                  >
                    <option value="student">Student</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
              </>
            )}
            <label className="block">
              <span className="mb-1.5 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                <Mail className="h-3.5 w-3.5" />
                Email
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:ring-2 focus:ring-violet-500/30"
                placeholder="you@school.edu"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                <Lock className="h-3.5 w-3.5" />
                Password
              </span>
              <input
                type="password"
                required
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:ring-2 focus:ring-violet-500/30"
                placeholder="••••••••"
                minLength={6}
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 transition hover:opacity-95 disabled:opacity-60"
            >
              {submitting ? (
                'Please wait…'
              ) : (
                <>
                  {isLogin ? 'Sign in' : 'Create account'}
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-[var(--muted)]">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="font-medium text-violet-600 hover:text-violet-500 dark:text-violet-400"
            >
              {isLogin ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
            </button>
          </p>
        </div>
        <p className="mt-8 text-center text-xs text-[var(--muted)]">
          Secured with Supabase Auth · Role-based access
        </p>
      </motion.div>
    </div>
  )
}
