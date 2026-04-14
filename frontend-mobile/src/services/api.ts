export { authApi } from './auth.service'
export { tripsApi } from './trips.service'
export { bookingsApi, paymentsApi } from './bookings.service'
export { userApi, reviewsApi, chatApi } from './user.service'
export { driverApi, vehiclesApi, earningsApi, heatmapApi } from './driver.service'
export { wilayasApi, adminApi } from './public.service'

import http from './http'
export default http
