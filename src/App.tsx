import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import Auth from './pages/Auth'
import StudentDashboard from './pages/StudentDashboard'
import AdminDashboard from './pages/AdminDashboard'
import Profile from './pages/Profile'
import { LoadingPage } from './components/ui/LoadingPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <LoadingPage />
  if (!user) return <Navigate to="/auth" replace />
  return <>{children}</>
}

/** Students land here; admins are sent to `/admin`. */
function StudentDashboardRoute() {
  const { profile, loading } = useAuth()
  if (loading) return <LoadingPage />
  if (profile?.role === 'admin') {
    return <Navigate to="/admin" replace />
  }
  return <StudentDashboard />
}

/** Admin-only area — file: `src/pages/AdminDashboard.tsx`. */
function AdminDashboardRoute() {
  const { profile, loading } = useAuth()
  if (loading) return <LoadingPage />
  if (profile?.role !== 'admin') {
    return <Navigate to="/dashboard" replace />
  }
  return <AdminDashboard />
}

function App() {
  return (
    <Routes>
      <Route path="/auth" element={<Auth />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <StudentDashboardRoute />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminDashboardRoute />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default App
