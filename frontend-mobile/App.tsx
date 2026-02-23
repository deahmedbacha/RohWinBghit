import 'react-native-gesture-handler'
import { useEffect, useState } from 'react'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { NavigationContainer } from '@react-navigation/native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as SplashScreen from 'expo-splash-screen'
import * as Font from 'expo-font'
import { PaperProvider } from 'react-native-paper'
import { theme } from './src/constants/theme'
import AppNavigator from './src/navigation/AppNavigator'
import { useAuthStore } from './src/store/authStore'
import { usePushNotifications } from './src/hooks/usePushNotifications'
import { ErrorBoundary } from './src/components/common/ErrorBoundary'
import * as Sentry from '@sentry/react-native'

Sentry.init({
  // TODO: Add your Sentry DSN here for production error tracking
  dsn: '',
  debug: __DEV__, // If `true`, Sentry will try to print out useful debugging information if something goes wrong with sending the event. Set it to `false` in production
  tracesSampleRate: 1.0,
})

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 2,
    },
  },
})

function App() {
  const [appIsReady, setAppIsReady] = useState(false)
  const initializeAuth = useAuthStore((state) => state.initializeAuth)
  const { expoPushToken, notification } = usePushNotifications()

  useEffect(() => {
    async function prepare() {
      try {
        /*
        // Load fonts
        await Font.loadAsync({
          'Inter-Regular': require('./assets/fonts/Inter-Regular.ttf'),
          'Inter-Medium': require('./assets/fonts/Inter-Medium.ttf'),
          'Inter-SemiBold': require('./assets/fonts/Inter-SemiBold.ttf'),
          'Inter-Bold': require('./assets/fonts/Inter-Bold.ttf'),
        })
        */

        // Initialize auth state
        await initializeAuth()
      } catch (e) {
        console.warn('Initialization warning:', e)
      } finally {
        setAppIsReady(true)
      }
    }

    prepare()
  }, [])

  useEffect(() => {
    if (appIsReady) {
      SplashScreen.hideAsync()
    }
  }, [appIsReady])

  if (!appIsReady) {
    return null
  }

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <PaperProvider theme={theme}>
            <NavigationContainer linking={{ enabled: false } as any}>
              <AppNavigator />
              <StatusBar style="light" translucent backgroundColor="transparent" />
            </NavigationContainer>
          </PaperProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  )
}

export default Sentry.wrap(App)
