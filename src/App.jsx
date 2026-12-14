import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Login from './pages/Login'
import DashboardLayout from './layouts/DashboardLayout'
import ProtectedRoute from './components/ProtectedRoute'
import AdminLanding from './pages/AdminLanding'

// Loaded on first visit, so the landing and login pages stay small
const Dashboard = lazy(() => import('./pages/Dashboard'))
const CemeteryMap = lazy(() => import('./pages/CemeteryMap'))
const GraveManagement = lazy(() => import('./pages/GraveManagement'))
const QRManagement = lazy(() => import('./pages/QRManagement'))
const UserManagement = lazy(() => import('./pages/UserManagement'))
const FeedbackManagement = lazy(() => import('./pages/FeedbackManagement'))
const Announcements = lazy(() => import('./pages/Announcements'))
const ActivityLog = lazy(() => import('./pages/ActivityLog'))
const AdminSettings = lazy(() => import('./pages/AdminSettings'))
const Signup = lazy(() => import('./pages/Signup'))

export default function App() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Routes>
        <Route path="/" element={<AdminLanding />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/map" element={<CemeteryMap />} />
            <Route path="/users" element={<UserManagement />} />
            <Route path="/graves" element={<GraveManagement />} />
            <Route path="/qr" element={<QRManagement />} />
            <Route path="/feedback" element={<FeedbackManagement />} />
            <Route path="/announcements" element={<Announcements />} />
            <Route path="/activity" element={<ActivityLog />} />
            <Route path="/settings" element={<AdminSettings />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  )
}