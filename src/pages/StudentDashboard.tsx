import { useCallback, useEffect, useRef, useState } from 'react'
import QrScanner from 'qr-scanner'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  QrCode,
  ScanLine,
  TrendingUp,
  XCircle,
} from 'lucide-react'
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
import { DashboardLayout } from '../components/layout/DashboardLayout'
import { Card } from '../components/ui/Card'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { cn } from '../lib/utils'

interface AttendanceRow {
  id: string
  date: string
  status: 'present' | 'absent'
  created_at?: string
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function insightText(rows: AttendanceRow[]): string {
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date))
  if (sorted.length < 3) {
    return 'Mark a few more days of attendance to unlock trend insights.'
  }
  const recent = sorted.slice(-7).filter((r) => r.status === 'present').length
  const prev = sorted.slice(-14, -7)
  const prevRate = prev.length ? prev.filter((r) => r.status === 'present').length / prev.length : 0
  const recentRate = Math.min(7, sorted.slice(-7).length)
    ? sorted.slice(-7).filter((r) => r.status === 'present').length /
      Math.max(1, sorted.slice(-7).length)
    : 0
  if (recentRate > prevRate + 0.1) {
    return 'Nice momentum — your attendance rate improved compared to the week before.'
  }
  if (recentRate < prevRate - 0.1) {
    return 'Attendance dipped slightly last week. Consistent check-ins help your streak.'
  }
  return `You've been present ${recent} of the last 7 recorded days. Keep it steady.`
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const [rows, setRows] = useState<AttendanceRow[]>([])
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const scannerRef = useRef<QrScanner | null>(null)

  const [viewMonth, setViewMonth] = useState(() => startOfMonth(new Date()))

  const fetchRows = useCallback(async () => {
    if (!user) return
    const { data, error } = await supabase
      .from('attendance')
      .select('id, date, status, created_at')
      .eq('user_id', user.id)
      .order('date', { ascending: false })
    if (error) {
      console.error(error)
      toast.error('Could not load attendance')
    } else {
      setRows(data ?? [])
    }
    setLoading(false)
  }, [user])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial Supabase load
    void fetchRows()
  }, [fetchRows])

  useEffect(() => {
    if (!user?.id) return
    const channel = supabase
      .channel(`student-attendance-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'attendance',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void fetchRows()
        },
      )
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user?.id, fetchRows])

  const today = new Date().toISOString().split('T')[0]
  const todayRow = rows.find((r) => r.date === today)
  const presentCount = rows.filter((r) => r.status === 'present').length
  const absentCount = rows.filter((r) => r.status === 'absent').length
  const denom = presentCount + absentCount
  const percentage = denom > 0 ? Math.round((presentCount / denom) * 100) : 0

  const pieData = [
    { name: 'Present', value: presentCount, color: '#22c55e' },
    { name: 'Absent', value: absentCount, color: '#ef4444' },
  ]

  const markPresent = async () => {
    if (!user) return
    if (todayRow) {
      toast.error('You already have a record for today')
      return
    }
    const { error } = await supabase.from('attendance').insert([
      { user_id: user.id, date: today, status: 'present' as const },
    ])
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success("You're marked present for today")
    void fetchRows()
  }

  const markFromQr = async (payload: string) => {
    if (!user) return
    const { data: session, error: sErr } = await supabase
      .from('sessions')
      .select('id, expires_at, qr_code')
      .eq('qr_code', payload)
      .maybeSingle()
    if (sErr || !session) {
      toast.error('Invalid or unknown session code')
      return
    }
    if (new Date(session.expires_at) < new Date()) {
      toast.error('This session has expired')
      return
    }
    if (todayRow) {
      toast.error('Attendance already recorded for today')
      return
    }
    const { error } = await supabase.from('attendance').insert([
      { user_id: user.id, date: today, status: 'present' as const },
    ])
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Attendance captured from session QR')
    void fetchRows()
  }

  const stopScanner = () => {
    scannerRef.current?.stop()
    scannerRef.current?.destroy()
    scannerRef.current = null
    setScanning(false)
  }

  const startScanner = async () => {
    if (!videoRef.current) return
    try {
      await QrScanner.listCameras()
    } catch {
      /* ignore */
    }
    stopScanner()
    const scanner = new QrScanner(
      videoRef.current,
      (result) => {
        void markFromQr(result.data)
        stopScanner()
      },
      {
        highlightScanRegion: true,
        highlightCodeOutline: true,
      },
    )
    scannerRef.current = scanner
    await scanner.start()
    setScanning(true)
  }

  useEffect(() => {
    return () => stopScanner()
  }, [])

  const year = viewMonth.getFullYear()
  const month = viewMonth.getMonth()
  const firstDow = startOfMonth(viewMonth).getDay()
  const totalDays = daysInMonth(year, month)
  const byDate = Object.fromEntries(rows.map((r) => [r.date, r.status]))

  const cells: (number | null)[] = []
  for (let i = 0; i < firstDow; i++) cells.push(null)
  for (let d = 1; d <= totalDays; d++) cells.push(d)

  if (loading) {
    return (
      <DashboardLayout title="Student" subtitle="Your attendance">
        <div className="flex h-64 items-center justify-center text-[var(--muted)]">Loading…</div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout
      title="Student dashboard"
      subtitle="Track presence, scan session QR codes, and review your calendar"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <motion.div whileHover={{ y: -2 }} transition={{ type: 'spring', stiffness: 400 }}>
              <Card className="relative overflow-hidden">
                <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                  Attendance rate
                </p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {percentage}%
                </p>
                <TrendingUp className="absolute right-4 top-4 h-10 w-10 text-emerald-500/15" />
              </Card>
            </motion.div>
            <Card>
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                Present
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-[var(--foreground)]">
                {presentCount}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                Absent
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-red-500">{absentCount}</p>
            </Card>
          </div>

          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-5 w-5 text-violet-500" />
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Calendar</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setViewMonth(new Date(year, month - 1, 1))
                  }
                  className="rounded-lg border border-[var(--sidebar-border)] px-3 py-1.5 text-sm hover:bg-[var(--hover)]"
                >
                  Prev
                </button>
                <span className="text-sm font-medium tabular-nums">
                  {viewMonth.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setViewMonth(new Date(year, month + 1, 1))
                  }
                  className="rounded-lg border border-[var(--sidebar-border)] px-3 py-1.5 text-sm hover:bg-[var(--hover)]"
                >
                  Next
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-[var(--muted)]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
              {cells.map((day, i) => {
                if (day === null) return <div key={`e-${i}`} />
                const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                const st = byDate[iso]
                return (
                  <div
                    key={iso}
                    className={cn(
                      'aspect-square rounded-xl border text-sm flex items-center justify-center font-medium transition-colors',
                      st === 'present' &&
                        'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                      st === 'absent' && 'border-red-500/40 bg-red-500/10 text-red-600',
                      !st && 'border-[var(--sidebar-border)] bg-[var(--app-bg)] text-[var(--muted)]',
                      iso === today && 'ring-2 ring-violet-500/50',
                    )}
                  >
                    {day}
                  </div>
                )
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">Distribution</h2>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={2}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-2 flex justify-center gap-4 text-xs text-[var(--muted)]">
              <li className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Present
              </li>
              <li className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-red-500" /> Absent
              </li>
            </ul>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--foreground)] mb-4">
              <ScanLine className="h-5 w-5 text-violet-500" />
              Mark attendance
            </h2>
            <p className="text-sm text-[var(--muted)] mb-4">
              Use the quick button for today, or scan a QR code from your instructor.
            </p>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => void markPresent()}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:opacity-95"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark present today
              </button>
              {!scanning ? (
                <button
                  type="button"
                  onClick={() => void startScanner()}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[var(--sidebar-border)] bg-[var(--app-bg)] py-3 text-sm font-medium hover:bg-[var(--hover)]"
                >
                  <QrCode className="h-4 w-4" />
                  Scan session QR
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopScanner}
                  className="flex items-center justify-center gap-2 rounded-xl border border-red-500/40 py-3 text-sm font-medium text-red-600 hover:bg-red-500/10"
                >
                  Stop camera
                </button>
              )}
            </div>
            {scanning ? (
              <div className="mt-4 overflow-hidden rounded-xl border border-[var(--sidebar-border)] bg-black">
                <video ref={videoRef} className="h-56 w-full object-cover" muted playsInline />
              </div>
            ) : null}
          </Card>

          <Card>
            <h2 className="text-sm font-semibold text-[var(--foreground)] mb-2">Insights</h2>
            <p className="text-sm text-[var(--muted)] leading-relaxed">{insightText(rows)}</p>
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">Recent records</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--sidebar-border)] text-left text-[var(--muted)]">
                <th className="pb-3 pr-4 font-medium">Date</th>
                <th className="pb-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 12).map((r) => (
                <tr key={r.id} className="border-b border-[var(--sidebar-border)]/60">
                  <td className="py-3 pr-4 tabular-nums">{r.date}</td>
                  <td className="py-3">
                    {r.status === 'present' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" /> Present
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-500">
                        <XCircle className="h-4 w-4" /> Absent
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={2} className="py-8 text-center text-[var(--muted)]">
                    No attendance rows yet — mark your first day.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </DashboardLayout>
  )
}
