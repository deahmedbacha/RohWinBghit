import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import LoadingSpinner from './LoadingSpinner'

interface ProtectedRouteProps {
  allowedRoles?: Array<'passenger' | 'driver' | 'admin'>
}

const ProtectedRoute = ({ allowedRoles }: ProtectedRouteProps) => {
  const { isAuthenticated, user, isLoading } = useAuthStore()

  // Session of a previous page load not checked yet
  if (isLoading) return <LoadingSpinner fullScreen />

  if (!isAuthenticated || !user || (allowedRoles && !allowedRoles.includes(user.role))) {
    return <Navigate to={isAuthenticated && user ? '/' : '/login'} replace />
  }

  return <Outlet />
}

export default ProtectedRoute
