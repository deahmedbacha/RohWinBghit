import { Outlet, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useAuthStore } from '../../store/authStore'

interface ProtectedRouteProps {
  allowedRoles?: Array<'passenger' | 'driver' | 'admin'>
}

const ProtectedRoute = ({ allowedRoles }: ProtectedRouteProps) => {
  const { isAuthenticated, user, isLoading } = useAuthStore()

  const navigate = useNavigate()
  const rolesString = allowedRoles?.join(',')

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        navigate('/login', { replace: true })
      } else if (allowedRoles && user && !allowedRoles.includes(user.role)) {
        navigate('/', { replace: true })
      }
    }
  }, [isLoading, isAuthenticated, user?.role, rolesString, navigate])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (!isAuthenticated || (allowedRoles && user && !allowedRoles.includes(user.role))) {
    return null // Return null while the useEffect redirects
  }

  return <Outlet />
}

export default ProtectedRoute
