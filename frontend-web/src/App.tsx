import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Suspense, lazy, useEffect } from 'react'
import ProtectedRoute from './components/common/ProtectedRoute'
import LoadingSpinner from './components/common/LoadingSpinner'
import AdminLayout from './components/layout/AdminLayout'
import DriverLayout from './components/layout/DriverLayout'
import PassengerLayout from './components/layout/PassengerLayout'
import { restoreSession } from './services/session'
import { useAuthStore } from './store/authStore'

// ─── Public Pages ───────────────────────────────────────────
const Home = lazy(() => import('./pages/Home'))
const Auth = lazy(() => import('./pages/auth/Auth'))
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'))
const TripSearch = lazy(() => import('./pages/trips/Search'))
const TripResults = lazy(() => import('./pages/trips/Results'))
const MapSearch = lazy(() => import('./pages/MapSearch'))
const TripTracking = lazy(() => import('./pages/TripTracking'))
const TripDetails = lazy(() => import('./pages/trips/Details'))

// ─── Passenger Pages ────────────────────────────────────────
const SearchTrips = lazy(() => import('./pages/passenger/SearchTrips'))
const MyBookings = lazy(() => import('./pages/passenger/MyBookings'))
const Payments = lazy(() => import('./pages/passenger/Payments'))
const PaymentResult = lazy(() => import('./pages/passenger/PaymentResult'))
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
const DocumentsReview = lazy(() => import('./pages/admin/DocumentsReview'))
const KYCVerification = lazy(() => import('./pages/admin/KYCVerification'))
const TransportManagement = lazy(() => import('./pages/admin/TransportManagement'))

// ─── Transport Pages ────────────────────────────────────────
const TransportSearch = lazy(() => import('./pages/transport/Search'))
const TransportCheckout = lazy(() => import('./pages/transport/Checkout'))

// ─── Redirect helpers ────────────────────────────────────────
// These are separate components so they call useLocation/useNavigate locally,
// preventing the top-level App from re-rendering on every navigation.

function RootRedirect() {
  const { isAuthenticated, user } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated) return
    if (user?.role === 'admin') navigate('/admin/dashboard', { replace: true })
    else if (user?.role === 'driver') navigate('/driver/dashboard', { replace: true })
    else navigate('/passenger', { replace: true })
  }, [isAuthenticated, user?.role, navigate])

  // While unauthenticated, show the home page
  if (!isAuthenticated) return <Home />
  // While redirecting, show nothing (navigate fires in the next tick)
  return null
}

function AuthRedirect({ initialView }: { initialView: 'login' | 'register' }) {
  const { isAuthenticated } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true })
  }, [isAuthenticated, navigate])

  if (isAuthenticated) return null
  return <Auth initialView={initialView} />
}

function TripResultsRedirect() {
  const { isAuthenticated } = useAuthStore()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated) navigate(`/passenger/trips/results${location.search}`, { replace: true })
  }, [isAuthenticated, location.search, navigate])

  if (isAuthenticated) return null
  return <TripResults />
}

function TripDetailsRedirect() {
  const location = useLocation()
  const { isAuthenticated } = useAuthStore()
  const navigate = useNavigate()
  const id = location.pathname.split('/').pop()

  useEffect(() => {
    if (isAuthenticated) navigate(`/passenger/trips/${id}`, { replace: true })
  }, [isAuthenticated, id, navigate])

  if (isAuthenticated) return null
  return <TripDetails />
}

function BookingRedirect() {
  const location = useLocation()
  const { isAuthenticated } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated) navigate(`/passenger${location.pathname}${location.search}`, { replace: true })
    else navigate('/login', { replace: true })
  }, [isAuthenticated, location.pathname, location.search, navigate])

  return null
}

// ─── App ─────────────────────────────────────────────────────
function App() {
  const isLoading = useAuthStore((state) => state.isLoading)

  // Who is this? Asked to the server on every page load, never read from storage
  useEffect(() => { restoreSession() }, [])

  if (isLoading) {
    return <LoadingSpinner fullScreen />
  }

  return (
    <Suspense fallback={<LoadingSpinner fullScreen />}>
        <Routes>
          {/* ─── Root ──────────────────────────────────────── */}
          <Route path="/" element={<RootRedirect />} />

          {/* Legacy redirects */}
          <Route path="my-bookings" element={<BookingRedirect />} />
          <Route path="profile" element={<BookingRedirect />} />
          <Route path="booking/*" element={<BookingRedirect />} />

          {/* ─── Auth ──────────────────────────────────────── */}
          <Route path="login" element={<AuthRedirect initialView="login" />} />
          <Route path="register" element={<AuthRedirect initialView="register" />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />

          {/* ─── Public Trip Routes ────────────────────────── */}
          <Route path="track/:token" element={<TripTracking />} />
          <Route path="trips/search" element={<TripSearch />} />
          <Route path="trips/search/map" element={<MapSearch />} />
          <Route path="trips/results" element={<TripResultsRedirect />} />
          <Route path="trips/:id" element={<TripDetailsRedirect />} />

          {/* ─── Public Transport Routes ─────────────────────── */}
          <Route path="transport/search" element={<TransportSearch />} />
          <Route path="transport/checkout" element={<TransportCheckout />} />

          {/* ─── Passenger ─────────────────────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={['passenger', 'driver', 'admin']} />}>
            <Route path="passenger" element={<PassengerLayout />}>
              <Route index element={<MyBookings />} />
              <Route path="search" element={<SearchTrips />} />
              <Route path="trips/results" element={<TripResults />} />
              <Route path="trips/:id" element={<TripDetails />} />
              <Route path="booking/checkout" element={<BookingCheckout />} />
              <Route path="booking/confirmation" element={<BookingConfirmation />} />
              <Route path="bookings" element={<MyBookings />} />
              <Route path="past-trips" element={<Navigate to="/passenger/bookings" replace />} />
              <Route path="payments" element={<Payments />} />
              <Route path="payments/result" element={<PaymentResult />} />
              <Route path="profile" element={<Profile />} />
              <Route path="messages" element={<Chat noLayout={true} />} />
              <Route path="messages/:userId" element={<Chat noLayout={true} />} />
              <Route path="*" element={<BookingRedirect />} />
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
              <Route path="documents" element={<DocumentsReview />} />
              <Route path="kyc" element={<KYCVerification />} />
              <Route path="transport" element={<TransportManagement />} />
            </Route>
          </Route>

          {/* ─── 404 ───────────────────────────────────────── */}
          <Route path="*" element={<NotFound />} />
        </Routes>
    </Suspense>
  )
}

export default App
