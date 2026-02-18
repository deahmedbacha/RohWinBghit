import { Routes, Route, useLocation, Navigate, Outlet } from 'react-router-dom'
import React, { Suspense, lazy } from 'react'
import { AnimatePresence } from 'framer-motion'
import ProtectedRoute from './components/common/ProtectedRoute'
import LoadingSpinner from './components/common/LoadingSpinner'
import AdminLayout from './components/layout/AdminLayout'
import DriverLayout from './components/layout/DriverLayout'
import PassengerLayout from './components/layout/PassengerLayout'
import { useAuthStore } from './store/authStore'

// ─── Public Pages ───────────────────────────────────────────
const Home = lazy(() => import('./pages/Home'))
const Auth = lazy(() => import('./pages/auth/Auth'))
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'))
const TripSearch = lazy(() => import('./pages/trips/Search'))
const TripResults = lazy(() => import('./pages/trips/Results'))
const MapSearch = lazy(() => import('./pages/MapSearch'))
const TripDetails = lazy(() => import('./pages/trips/Details'))

// ─── Passenger Pages ────────────────────────────────────────
const SearchTrips = lazy(() => import('./pages/passenger/SearchTrips'))
const MyBookings = lazy(() => import('./pages/passenger/MyBookings'))
const PastTrips = lazy(() => import('./pages/passenger/PastTrips'))
const Payments = lazy(() => import('./pages/passenger/Payments'))
const Profile = lazy(() => import('./pages/passenger/Profile'))
const BookingCheckout = lazy(() => import('./pages/booking/Checkout'))
const BookingConfirmation = lazy(() => import('./pages/booking/Confirmation'))

// ─── Driver Pages ───────────────────────────────────────────
const PublishTrip = lazy(() => import('./pages/driver/PublishTrip'))
const DriverDashboard = lazy(() => import('./pages/driver/DriverDashboard'))
const DriverVehicles = lazy(() => import('./pages/driver/MyVehicles'))
const TripHistory = lazy(() => import('./pages/driver/History'))
const DriverWallet = lazy(() => import('./pages/driver/Wallet'))
const DriverTrips = lazy(() => import('./pages/driver/MyTrips'))
const DriverVerification = lazy(() => import('./pages/driver/Verification'))
const DriverSettings = lazy(() => import('./pages/driver/Settings'))
const TripManagement = lazy(() => import('./pages/driver/TripManagement'))

// ─── Shared ─────────────────────────────────────────────────
const Chat = lazy(() => import('./pages/chat/Chat'))
const NotFound = lazy(() => import('./pages/NotFound'))

// ─── Admin Pages ────────────────────────────────────────────
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const AdminUsers = lazy(() => import('./pages/admin/UsersManagement'))
const VehiclesVerification = lazy(() => import('./pages/admin/VehiclesVerification'))
const TripsMonitoring = lazy(() => import('./pages/admin/TripsMonitoring'))
const DriversManagement = lazy(() => import('./pages/admin/DriversManagement'))
const BookingsManagement = lazy(() => import('./pages/admin/BookingsManagement'))
const PaymentsManagement = lazy(() => import('./pages/admin/PaymentsManagement'))
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'))

function App() {

  const { user, isAuthenticated } = useAuthStore()
  const location = useLocation()
  const [isHydrated, setIsHydrated] = React.useState(false)

  React.useEffect(() => {
    const checkHydration = () => {
      setIsHydrated(true)
    }
    checkHydration()
  }, [])

  if (!isHydrated) {
    return <LoadingSpinner fullScreen />
  }

  return (
    <Suspense fallback={<LoadingSpinner fullScreen />}>
      <AnimatePresence mode="wait">
        <Routes>
          {/* ─── Root Redirect ─────────────────────────────── */}
          <Route path="/" element={
            isAuthenticated
              ? user?.role === 'admin'
                ? <Navigate to="/admin/dashboard" replace />
                : user?.role === 'driver'
                  ? <Navigate to="/driver/dashboard" replace />
                  : <Navigate to="/passenger" replace />
              : <Home />
          } />

          {/* Legacy redirects */}
          <Route path="my-bookings" element={<Navigate to="/passenger/bookings" replace />} />
          <Route path="profile" element={<Navigate to="/passenger/profile" replace />} />
          <Route path="booking/*" element={
            isAuthenticated ? <Navigate to={`/passenger${location.pathname}${location.search}`} replace /> : <Navigate to="/login" replace />
          } />

          {/* ─── Auth (Standalone) ─────────────────────────── */}
          <Route path="login" element={isAuthenticated ? <Navigate to="/" replace /> : <Auth initialView="login" />} />
          <Route path="register" element={isAuthenticated ? <Navigate to="/" replace /> : <Auth initialView="register" />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />

          {/* ─── Public Trip Routes ────────────────────────── */}
          <Route path="trips/search" element={<TripSearch />} />
          <Route path="trips/search/map" element={<MapSearch />} />
          <Route path="trips/results" element={
            isAuthenticated ? <Navigate to={`/passenger/trips/results${location.search}`} replace /> : <TripResults />
          } />
          <Route path="trips/:id" element={
            isAuthenticated ? <Navigate to={`/passenger/trips/${location.pathname.split('/').pop()}`} replace /> : <TripDetails />
          } />

          {/* ─── Passenger (Flat Routing) ──────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={['passenger', 'driver', 'admin']} />}>
            <Route path="passenger" element={<PassengerLayout />}>
              <Route index element={<MyBookings />} />
              <Route path="search" element={<SearchTrips />} />
              <Route path="trips/results" element={<TripResults />} />
              <Route path="trips/:id" element={<TripDetails />} />
              <Route path="booking/:bookingId/checkout" element={<BookingCheckout />} />
              <Route path="booking/:bookingId/confirmation" element={<BookingConfirmation />} />
              <Route path="booking/checkout" element={<BookingCheckout />} />
              <Route path="booking/confirmation" element={<BookingConfirmation />} />
              <Route path="bookings" element={<MyBookings />} />
              <Route path="past-trips" element={<PastTrips />} />
              <Route path="payments" element={<Payments />} />
              <Route path="profile" element={<Profile />} />
              <Route path="messages" element={<Chat noLayout={true} />} />
              <Route path="messages/:userId" element={<Chat noLayout={true} />} />
              <Route path="*" element={<Navigate to="/passenger" replace />} />
            </Route>
          </Route>

          {/* ─── Driver ────────────────────────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={['driver', 'admin']} />}>
            <Route path="driver" element={<DriverLayout />}>
              <Route index element={<DriverDashboard />} />
              <Route path="dashboard" element={<DriverDashboard />} />
              <Route path="wallet" element={<DriverWallet />} />
              <Route path="history" element={<TripHistory />} />
              <Route path="vehicles" element={<DriverVehicles />} />
              <Route path="my-trips" element={<DriverTrips />} />
              <Route path="trips/:id/manage" element={<TripManagement />} />
              <Route path="publish" element={<PublishTrip />} />
              <Route path="verification" element={<DriverVerification />} />
              <Route path="settings" element={<DriverSettings />} />
              <Route path="messages" element={<Chat noLayout={true} />} />
              <Route path="messages/:userId" element={<Chat noLayout={true} />} />
            </Route>
          </Route>


          {/* ─── Admin ─────────────────────────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="drivers" element={<DriversManagement />} />
              <Route path="vehicles" element={<VehiclesVerification />} />
              <Route path="trips" element={<TripsMonitoring />} />
              <Route path="bookings" element={<BookingsManagement />} />
              <Route path="payments" element={<PaymentsManagement />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Route>

          {/* ─── 404 ───────────────────────────────────────── */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AnimatePresence>
    </Suspense>
  )
}

export default App
