import { Link, useNavigate } from 'react-router-dom'
import { LogOut, Menu, Moon, Sun } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { cn } from '../../lib/utils'

interface TopNavProps {
  title: string
  subtitle?: string
  onMenuClick?: () => void
}

export function TopNav({ title, subtitle, onMenuClick }: TopNavProps) {
  const { profile, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--sidebar-border)] bg-[var(--header-bg)]/80 px-4 backdrop-blur-xl sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden rounded-xl p-2 text-[var(--muted)] hover:bg-[var(--hover)]"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0 text-left">
          <h1 className="truncate text-lg font-semibold tracking-tight text-[var(--foreground)]">
            {title}
          </h1>
          {subtitle ? (
            <p className="truncate text-sm text-[var(--muted)]">{subtitle}</p>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={toggle}
          className={cn(
            'rounded-xl p-2.5 text-[var(--muted)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--foreground)]',
          )}
          aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
        <Link
          to="/profile"
          className="hidden sm:flex items-center gap-2 rounded-full border border-[var(--sidebar-border)] bg-[var(--card-bg)] py-1 pl-1 pr-3 text-sm hover:border-violet-500/40 transition-colors"
        >
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt=""
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-500/20 text-xs font-semibold text-violet-600 dark:text-violet-300">
              {(profile?.name ?? '?').slice(0, 1).toUpperCase()}
            </div>
          )}
          <span className="max-w-[120px] truncate font-medium text-[var(--foreground)]">
            {profile?.name ?? 'Profile'}
          </span>
        </Link>
        <button
          type="button"
          onClick={async () => {
            await signOut()
            navigate('/auth', { replace: true })
          }}
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Sign out</span>
        </button>
      </div>
    </header>
  )
}
