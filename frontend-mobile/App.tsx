import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useEffect, useState } from 'react'
import { LogBox } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { NavigationContainer } from '@react-navigation/native'
import { QueryClientProvider } from '@tanstack/react-query'
import * as SplashScreen from 'expo-splash-screen'
import * as Font from 'expo-font'
import { PaperProvider } from 'react-native-paper'
import { theme } from './src/constants/theme'
import AppNavigator from './src/navigation/AppNavigator'
import { useAuthStore } from './src/store/authStore'
import { queryClient } from './src/services/queryClient'
import { scrubBreadcrumb, scrubEvent } from './src/utils/sentryScrub'
import { usePushNotifications } from './src/hooks/usePushNotifications'
import { ErrorBoundary } from './src/components/common/ErrorBoundary'
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import * as Sentry from '@sentry/react-native'
import { ThemeProvider, useTheme } from './src/context/ThemeContext'
import { initI18n } from './src/i18n'

const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN

LogBox.ignoreLogs(['[expo-av]']);

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    debug: __DEV__,
    tracesSampleRate: 1.0,
    sendDefaultPii: false,
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
  })
}

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync()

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

        // Initialize i18n before any UI renders
        await initI18n()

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
      <ThemeProvider>
        <ErrorBoundary>
          <QueryClientProvider client={queryClient}>
            <AppContent />
          </QueryClientProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  )
}

function AppContent() {
  const { isDark, colors } = useTheme();
  
  // Create a dynamic Paper theme based on current colors
  const paperTheme = {
    ...theme,
    dark: isDark,
    colors: {
      ...theme.colors,
      primary: colors.primary,
      background: colors.background,
      surface: colors.surface,
      text: colors.textPrimary,
      onSurface: colors.textPrimary,
      outline: colors.border,
    }
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <PaperProvider theme={paperTheme}>
          <NavigationContainer linking={{ enabled: false } as any}>
            <AppNavigator />
            <StatusBar style={isDark ? "light" : "dark"} translucent backgroundColor="transparent" />
          </NavigationContainer>
        </PaperProvider>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

export default SENTRY_DSN ? Sentry.wrap(App) : App
