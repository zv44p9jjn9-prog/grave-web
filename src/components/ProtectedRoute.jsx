
import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { db } from '../lib/db'

export default function ProtectedRoute() {
  const [loading, setLoading] = useState(true)
  const [authorized, setAuthorized] = useState(false)

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { user }, error } = await db.auth.getUser()

      if (error || !user) {
        setAuthorized(false)
        setLoading(false)
        return
      }

      const { data, error: userError } = await db
        .from('user_management')
        .select('role, status')
        .eq('id', user.id)
        .single()

      if (
        !userError &&
        data?.role === 'admin' &&
        data?.status === 'active'
      ) {
        setAuthorized(true)
      } else {
        setAuthorized(false)
      }

      setLoading(false)
    }

    checkAdmin()
  }, [])

  if (loading) {
    return <p>Checking access...</p>
  }

  if (!authorized) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
