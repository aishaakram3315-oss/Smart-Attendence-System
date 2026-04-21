import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  UserCircle,
  ClipboardCheck,
  Users,
  Table2,
  QrCode,
  Sparkles,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAuth } from '../../contexts/AuthContext'

const studentLinks = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/profile', label: 'Profile', icon: UserCircle, end: false },
]

/** Admin UI lives at `/admin` — see `src/pages/AdminDashboard.tsx`. */
const adminLinks = [
  { to: '/admin', tab: 'overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin', tab: 'students', label: 'Students', icon: Users },
  { to: '/admin', tab: 'attendance', label: 'Attendance', icon: Table2 },
  { to: '/admin', tab: 'qr', label: 'QR Sessions', icon: QrCode },
  { to: '/profile', tab: null, label: 'Profile', icon: UserCircle },
]

interface SidebarProps {
  mobileOpen: boolean
  onNavigate?: () => void
}

export function Sidebar({ mobileOpen, onNavigate }: SidebarProps) {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'admin'
  const location = useLocation()
  const currentTab = new URLSearchParams(location.search).get('tab') ?? 'overview'

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)]',
        'transition-transform duration-200 ease-out lg:static lg:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      )}
    >
      <div className="flex h-16 items-center gap-2 px-6 border-b border-[var(--sidebar-border)]">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/25">
          <ClipboardCheck className="h-5 w-5" />
        </div>
        <div className="text-left">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">Smart</p>
          <p className="text-sm font-semibold text-[var(--foreground)]">Attendance</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {!isAdmin &&
          studentLinks.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to + label}
              to={to}
              end={end}
              onClick={() => onNavigate?.()}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                    : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--foreground)]',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0 opacity-90" />
              {label}
            </NavLink>
          ))}

        {isAdmin &&
          adminLinks.map(({ to, tab, label, icon: Icon }) => {
            const active =
              to === '/profile'
                ? location.pathname === '/profile'
                : location.pathname === '/admin' &&
                  (tab === 'overview' ? currentTab === 'overview' : currentTab === tab)
            const href = tab && to === '/admin' ? `${to}?tab=${tab}` : to
            return (
              <NavLink
                key={href + label}
                to={href}
                onClick={() => onNavigate?.()}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                    : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--foreground)]',
                )}
              >
                <Icon className="h-4 w-4 shrink-0 opacity-90" />
                {label}
              </NavLink>
            )
          })}
      </nav>
      <div className="p-4 border-t border-[var(--sidebar-border)]">
        <div className="flex items-center gap-2 rounded-xl bg-[var(--hover)] px-3 py-2 text-xs text-[var(--muted)]">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          {isAdmin ? 'Admin workspace' : 'Student workspace'}
        </div>
      </div>
    </aside>
  )
}
