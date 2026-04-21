import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  Users,
  UserCheck,
  Download,
  Trash2,
  Link2,
  PieChart as PieChartIcon,
  BarChart3,
  Sparkles,
  RefreshCw,
  Plus,
  ArrowUpDown,
  CalendarDays,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { DashboardLayout } from '../components/layout/DashboardLayout'
import { Card } from '../components/ui/Card'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { cn } from '../lib/utils'

interface AttendanceRow {
  id: string
  user_id: string
  date: string
  status: 'present' | 'absent'
  created_at?: string
  profiles?: { name: string } | null
}

interface StudentRow {
  id: string
  name: string
  role: string
}

interface SessionRow {
  id: string
  qr_code: string
  created_at: string
  expires_at: string
}

const TAB_IDS = ['overview', 'students', 'attendance', 'qr'] as const
type TabId = (typeof TAB_IDS)[number]

function adminInsight(rows: AttendanceRow[], studentCount: number): string {
  if (studentCount === 0) return 'Invite students to register so you can track cohort attendance.'
  const last7 = rows.filter((r) => {
    const d = new Date(r.date)
    const now = new Date()
    const diff = (now.getTime() - d.getTime()) / (1000 * 3600 * 24)
    return diff <= 7
  })
  const rate =
    last7.length === 0
      ? 0
      : last7.filter((r) => r.status === 'present').length / last7.length
  if (rate >= 0.9) return 'Strong week — most recent check-ins are present. Consider celebrating consistency.'
  if (rate >= 0.7) return 'Healthy attendance trend. Watch for students falling below 70% over time.'
  return 'Attendance has room to improve. Nudge students who miss consecutive sessions.'
}

/**
 * Admin dashboard — route: `/admin` (tabs: `?tab=overview|students|attendance|qr`).
 * File: `src/pages/AdminDashboard.tsx`.
 */
export default function AdminDashboard() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const rawTab = searchParams.get('tab') ?? 'overview'
  const tab = (TAB_IDS.includes(rawTab as TabId) ? rawTab : 'overview') as TabId

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [students, setStudents] = useState<StudentRow[]>([])
  const [attendance, setAttendance] = useState<AttendanceRow[]>([])
  const [sessions, setSessions] = useState<SessionRow[]>([])
  const [totalStudents, setTotalStudents] = useState(0)
  const [todayPresent, setTodayPresent] = useState(0)
  const [qrImage, setQrImage] = useState('')

  /** Empty string = show all dates */
  const [filterDate, setFilterDate] = useState('')
  const [filterStudent, setFilterStudent] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'date' | 'student' | 'status'>('date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const [manualStudent, setManualStudent] = useState('')
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().split('T')[0])
  const [manualStatus, setManualStatus] = useState<'present' | 'absent'>('present')
  const [savingManual, setSavingManual] = useState(false)

  const fetchAll = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent
    if (!silent) setRefreshing(true)
    const today = new Date().toISOString().split('T')[0]

    try {
      const { count: sc } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'student')

      setTotalStudents(sc ?? 0)

      const { count: tc } = await supabase
        .from('attendance')
        .select('*', { count: 'exact', head: true })
        .eq('date', today)
        .eq('status', 'present')
      setTodayPresent(tc ?? 0)

      const { data: att, error: attErr } = await supabase
        .from('attendance')
        .select('id, user_id, date, status, created_at, profiles(name)')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })

      if (attErr) {
        console.error(attErr)
        toast.error(attErr.message)
      } else {
        const rows = (att ?? []) as Array<
          Omit<AttendanceRow, 'profiles'> & {
            profiles: { name: string } | { name: string }[] | null
          }
        >
        setAttendance(
          rows.map((r) => ({
            ...r,
            profiles: Array.isArray(r.profiles) ? r.profiles[0] ?? null : r.profiles,
          })),
        )
      }

      const { data: studs, error: se } = await supabase
        .from('profiles')
        .select('id, name, role')
        .eq('role', 'student')
        .order('name')
      if (se) console.error(se)
      else setStudents((studs as StudentRow[]) ?? [])

      const { data: sess, error: sessErr } = await supabase
        .from('sessions')
        .select('id, qr_code, created_at, expires_at')
        .order('created_at', { ascending: false })
        .limit(40)
      if (sessErr) console.error(sessErr)
      else setSessions((sess as SessionRow[]) ?? [])
    } finally {
      if (!silent) setRefreshing(false)
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchAll()
  }, [fetchAll])

  useEffect(() => {
    const channel = supabase
      .channel('admin-attendance')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'attendance' },
        () => {
          void fetchAll({ silent: true })
        },
      )
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [fetchAll])

  const today = new Date().toISOString().split('T')[0]

  const barData = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of attendance) {
      if (r.status !== 'present') continue
      map.set(r.date, (map.get(r.date) ?? 0) + 1)
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-7)
      .map(([date, present]) => ({ date: date.slice(5), present }))
  }, [attendance])

  const pieToday = useMemo(() => {
    const rows = attendance.filter((r) => r.date === today)
    const p = rows.filter((r) => r.status === 'present').length
    const a = rows.filter((r) => r.status === 'absent').length
    return [
      { name: 'Present', value: p, color: '#22c55e' },
      { name: 'Absent', value: a, color: '#ef4444' },
    ]
  }, [attendance, today])

  const filteredTable = useMemo(() => {
    return attendance.filter((r) => {
      if (filterDate && r.date !== filterDate) return false
      if (filterStudent !== 'all' && r.user_id !== filterStudent) return false
      return true
    })
  }, [attendance, filterDate, filterStudent])

  const sortedTable = useMemo(() => {
    const arr = [...filteredTable]
    const dir = sortDir === 'asc' ? 1 : -1
    arr.sort((a, b) => {
      if (sortBy === 'date') {
        const c = a.date.localeCompare(b.date)
        return c * dir
      }
      if (sortBy === 'status') {
        const c = a.status.localeCompare(b.status)
        return c * dir
      }
      const an = a.profiles?.name ?? ''
      const bn = b.profiles?.name ?? ''
      return an.localeCompare(bn) * dir
    })
    return arr
  }, [filteredTable, sortBy, sortDir])

  const toggleSort = (key: typeof sortBy) => {
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(key)
      setSortDir(key === 'date' ? 'desc' : 'asc')
    }
  }

  const generateQr = async () => {
    const token = crypto.randomUUID()
    const payload = `attendance-session:${token}`
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    const { error } = await supabase.from('sessions').insert([
      { qr_code: payload, expires_at: expires },
    ])
    if (error) {
      toast.error(error.message)
      return
    }
    try {
      const img = await QRCode.toDataURL(payload, { margin: 2, width: 280 })
      setQrImage(img)
      toast.success('Session QR ready (valid ~1 hour)')
      void fetchAll({ silent: true })
    } catch {
      toast.error('Could not render QR')
    }
  }

  const removeStudent = async (id: string) => {
    if (id === user?.id) {
      toast.error('You cannot remove your own account here')
      return
    }
    if (!confirm('Remove this student profile? They will lose dashboard access until a profile is restored.')) return
    const { error } = await supabase.from('profiles').delete().eq('id', id).eq('role', 'student')
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Student removed')
    void fetchAll({ silent: true })
  }

  const copyAuthLink = () => {
    const url = `${window.location.origin}/auth`
    void navigator.clipboard.writeText(url)
    toast.success('Signup link copied')
  }

  const exportCsv = () => {
    const header = 'date,student,status,user_id'
    const lines = sortedTable.map((r) => {
      const name = r.profiles?.name ?? ''
      return [r.date, `"${name.replace(/"/g, '""')}"`, r.status, r.user_id].join(',')
    })
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `attendance-export-${today}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    toast.success('CSV downloaded')
  }

  const deleteAttendance = async (id: string) => {
    if (!confirm('Delete this attendance record?')) return
    const { error } = await supabase.from('attendance').delete().eq('id', id)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Record deleted')
    void fetchAll({ silent: true })
  }

  const updateAttendanceStatus = async (id: string, status: 'present' | 'absent') => {
    const { error } = await supabase.from('attendance').update({ status }).eq('id', id)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Status updated')
    void fetchAll({ silent: true })
  }

  const submitManualAttendance = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!manualStudent) {
      toast.error('Choose a student')
      return
    }
    setSavingManual(true)
    try {
      const { error: insErr } = await supabase.from('attendance').insert([
        { user_id: manualStudent, date: manualDate, status: manualStatus },
      ])
      if (insErr) {
        if (insErr.code === '23505' || insErr.message.includes('unique')) {
          const { error: upErr } = await supabase
            .from('attendance')
            .update({ status: manualStatus })
            .eq('user_id', manualStudent)
            .eq('date', manualDate)
          if (upErr) {
            toast.error(upErr.message)
            return
          }
          toast.success('Existing row updated for that day')
        } else {
          toast.error(insErr.message)
          return
        }
      } else {
        toast.success('Attendance saved')
      }
      void fetchAll({ silent: true })
    } finally {
      setSavingManual(false)
    }
  }

  if (loading) {
    return (
      <DashboardLayout title="Admin" subtitle="Operations">
        <div className="flex h-64 items-center justify-center text-[var(--muted)]">Loading…</div>
      </DashboardLayout>
    )
  }

  const insight = adminInsight(attendance, totalStudents)

  const tabLinks: { id: TabId; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'students', label: 'Students' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'qr', label: 'QR & sessions' },
  ]

  return (
    <DashboardLayout
      title="Admin dashboard"
      subtitle="URL: /admin — Overview, students, attendance CRUD, QR sessions"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <nav className="flex flex-wrap gap-2" aria-label="Admin sections">
          {tabLinks.map(({ id, label }) => (
            <Link
              key={id}
              to={`/admin?tab=${id}`}
              className={cn(
                'rounded-xl px-4 py-2 text-sm font-medium transition-colors',
                tab === id
                  ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 ring-1 ring-violet-500/30'
                  : 'bg-[var(--card-bg)] text-[var(--muted)] border border-[var(--sidebar-border)] hover:bg-[var(--hover)]',
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => void fetchAll()}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[var(--sidebar-border)] px-4 py-2 text-sm font-medium hover:bg-[var(--hover)] disabled:opacity-50"
        >
          <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          Refresh data
        </button>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <motion.div whileHover={{ y: -2 }}>
              <Card className="relative overflow-hidden">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-600">
                    <Users className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                      Students
                    </p>
                    <p className="text-3xl font-semibold tabular-nums">{totalStudents}</p>
                  </div>
                </div>
              </Card>
            </motion.div>
            <Card className="relative overflow-hidden">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
                  <UserCheck className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                    Present today
                  </p>
                  <p className="text-3xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {todayPresent}
                  </p>
                </div>
              </div>
            </Card>
            <Card>
              <div className="flex items-start gap-2">
                <Sparkles className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)]">Insights</p>
                  <p className="mt-1 text-sm text-[var(--muted)] leading-relaxed">{insight}</p>
                </div>
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <div className="mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-violet-500" />
                <h2 className="text-lg font-semibold">Present count by day</h2>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="present" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="lg:col-span-2">
              <div className="mb-4 flex items-center gap-2">
                <PieChartIcon className="h-5 w-5 text-fuchsia-500" />
                <h2 className="text-lg font-semibold">Today</h2>
              </div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieToday}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {pieToday.map((e) => (
                        <Cell key={e.name} fill={e.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-[var(--muted)] text-center">
                Based on rows recorded for {today}
              </p>
            </Card>
          </div>

          <p className="text-sm text-[var(--muted)]">
            Tip: Open{' '}
            <Link to="/admin?tab=attendance" className="font-medium text-violet-600 dark:text-violet-400">
              Attendance
            </Link>{' '}
            to add or edit records, or{' '}
            <Link to="/admin?tab=qr" className="font-medium text-violet-600 dark:text-violet-400">
              QR & sessions
            </Link>{' '}
            for check-in codes.
          </p>
        </div>
      )}

      {tab === 'students' && (
        <Card>
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[var(--foreground)]">Students</h2>
              <p className="text-sm text-[var(--muted)]">
                Share the signup page — new users choose <strong>Student</strong> during registration.
              </p>
            </div>
            <button
              type="button"
              onClick={copyAuthLink}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--sidebar-border)] px-4 py-2.5 text-sm font-medium hover:bg-[var(--hover)]"
            >
              <Link2 className="h-4 w-4" />
              Copy signup link
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--sidebar-border)] text-left text-[var(--muted)]">
                  <th className="pb-3 pr-4 font-medium">Name</th>
                  <th className="pb-3 pr-4 font-medium">User ID</th>
                  <th className="pb-3 font-medium w-28">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id} className="border-b border-[var(--sidebar-border)]/60">
                    <td className="py-3 pr-4 font-medium text-[var(--foreground)]">{s.name}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-[var(--muted)]">{s.id}</td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => void removeStudent(s.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-red-600 hover:bg-red-500/10 dark:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-10 text-center text-[var(--muted)]">
                      No students yet. Copy the signup link to onboard your class.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'attendance' && (
        <div className="space-y-6">
          <Card>
            <h2 className="text-lg font-semibold text-[var(--foreground)] mb-1">Add or update a row</h2>
            <p className="text-sm text-[var(--muted)] mb-4">
              Admins can insert or update attendance for any student (one row per student per day).
            </p>
            <form
              onSubmit={(e) => void submitManualAttendance(e)}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
            >
              <label className="text-xs font-medium text-[var(--muted)]">
                Student
                <select
                  required
                  value={manualStudent}
                  onChange={(e) => setManualStudent(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-3 py-2 text-sm"
                >
                  <option value="">Select…</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-[var(--muted)]">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5" />
                  Date
                </span>
                <input
                  type="date"
                  required
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-medium text-[var(--muted)]">
                Status
                <select
                  value={manualStatus}
                  onChange={(e) => setManualStatus(e.target.value as 'present' | 'absent')}
                  className="mt-1 block w-full rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-3 py-2 text-sm"
                >
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                </select>
              </label>
              <button
                type="submit"
                disabled={savingManual || students.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 hover:opacity-95 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {savingManual ? 'Saving…' : 'Save'}
              </button>
            </form>
          </Card>

          <Card>
            <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[var(--foreground)]">All records</h2>
                <p className="text-sm text-[var(--muted)]">
                  Filter by day or student, sort columns, edit status, delete, or export CSV.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <label className="text-xs font-medium text-[var(--muted)]">
                  Date
                  <input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="mt-1 block rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setFilterDate('')}
                    className="mt-1 text-xs text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    Show all dates
                  </button>
                </label>
                <label className="text-xs font-medium text-[var(--muted)]">
                  Student
                  <select
                    value={filterStudent}
                    onChange={(e) => setFilterStudent(e.target.value)}
                    className="mt-1 block rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-3 py-2 text-sm min-w-[180px]"
                  >
                    <option value="all">All students</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="inline-flex items-center gap-2 self-end rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                >
                  <Download className="h-4 w-4" />
                  Export CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--sidebar-border)] text-left text-[var(--muted)]">
                    <th className="pb-3 pr-4 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('student')}
                        className="inline-flex items-center gap-1 hover:text-[var(--foreground)]"
                      >
                        Student
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-70" />
                      </button>
                    </th>
                    <th className="pb-3 pr-4 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('date')}
                        className="inline-flex items-center gap-1 hover:text-[var(--foreground)]"
                      >
                        Date
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-70" />
                      </button>
                    </th>
                    <th className="pb-3 pr-4 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[var(--foreground)]"
                      >
                        Status
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-70" />
                      </button>
                    </th>
                    <th className="pb-3 font-medium w-40">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedTable.map((r) => (
                    <tr key={r.id} className="border-b border-[var(--sidebar-border)]/60">
                      <td className="py-3 pr-4">{r.profiles?.name ?? '—'}</td>
                      <td className="py-3 pr-4 tabular-nums">{r.date}</td>
                      <td className="py-3 pr-4">
                        <select
                          value={r.status}
                          onChange={(e) =>
                            void updateAttendanceStatus(r.id, e.target.value as 'present' | 'absent')
                          }
                          className={cn(
                            'rounded-lg border border-[var(--sidebar-border)] bg-[var(--app-bg)] px-2 py-1 text-sm font-medium',
                            r.status === 'present' ? 'text-emerald-600' : 'text-red-500',
                          )}
                        >
                          <option value="present">present</option>
                          <option value="absent">absent</option>
                        </select>
                      </td>
                      <td className="py-3">
                        <button
                          type="button"
                          onClick={() => void deleteAttendance(r.id)}
                          className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {sortedTable.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-[var(--muted)]">
                        No rows for this filter. Clear the date filter to see all dates.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === 'qr' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="text-lg font-semibold text-[var(--foreground)] mb-2">Session QR</h2>
            <p className="text-sm text-[var(--muted)] mb-6">
              Creates a row in <code className="rounded bg-[var(--hover)] px-1">sessions</code> and encodes the
              token for students to scan (Student dashboard → Scan session QR).
            </p>
            <button
              type="button"
              onClick={() => void generateQr()}
              className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 hover:opacity-95"
            >
              Generate new QR
            </button>
            {qrImage ? (
              <div className="mt-8 flex flex-col items-center gap-4">
                <img
                  src={qrImage}
                  alt="Attendance QR"
                  className="rounded-2xl border border-[var(--sidebar-border)] bg-white p-4"
                />
                <p className="text-xs text-[var(--muted)] text-center">
                  Students open their dashboard → Scan session QR — allow camera access.
                </p>
              </div>
            ) : null}
          </Card>

          <Card>
            <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">Recent sessions</h2>
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--sidebar-border)] text-left text-[var(--muted)]">
                    <th className="pb-2 pr-2 font-medium">Created</th>
                    <th className="pb-2 pr-2 font-medium">Expires</th>
                    <th className="pb-2 font-medium">Preview</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => {
                    const expired = new Date(s.expires_at) < new Date()
                    return (
                      <tr key={s.id} className="border-b border-[var(--sidebar-border)]/60">
                        <td className="py-2 pr-2 tabular-nums text-[var(--foreground)]">
                          {new Date(s.created_at).toLocaleString()}
                        </td>
                        <td className={cn('py-2 pr-2 tabular-nums', expired && 'text-red-500')}>
                          {new Date(s.expires_at).toLocaleString()}
                          {expired ? ' (expired)' : ''}
                        </td>
                        <td className="py-2 font-mono text-[var(--muted)] truncate max-w-[140px]" title={s.qr_code}>
                          {s.qr_code.slice(0, 24)}…
                        </td>
                      </tr>
                    )
                  })}
                  {sessions.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-[var(--muted)]">
                        No sessions yet. Generate a QR above.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </DashboardLayout>
  )
}
