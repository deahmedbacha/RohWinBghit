import React, { useEffect, useState } from 'react';
import { LogBox } from 'react-native';
import { Provider as PaperProvider } from 'react-native-paper';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Font from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';

// Prevent Reanimated from warning about shared value reads during render
configureReanimatedLogger({
    level: ReanimatedLogLevel.warn,
    strict: false,
});

import AppNavigator from './navigation/AppNavigator';
import { theme } from './constants/theme';
import { useAuthStore } from './store/authStore';

// Prevent splash screen from auto-hiding
SplashScreen.preventAutoHideAsync();

LogBox.ignoreLogs([
    'Non-serializable values were found in the navigation state',
    '[Mapbox] Accessibility',
]);

const queryClient = new QueryClient();

export const navigationRef = createNavigationContainerRef<any>();

export default function App() {
    const [appIsReady, setAppIsReady] = useState(false);
    const checkAuth = useAuthStore((state) => state.checkAuth);

    useEffect(() => {
        async function prepare() {
            try {
                // Build fonts object correctly for Expo
                await Font.loadAsync({
                    'OpenSans-Regular': require('./assets/fonts/OpenSans-Regular.ttf'),
                    'OpenSans-SemiBold': require('./assets/fonts/OpenSans-SemiBold.ttf'),
                    'OpenSans-Bold': require('./assets/fonts/OpenSans-Bold.ttf'),
                    'OpenSans-ExtraBold': require('./assets/fonts/OpenSans-ExtraBold.ttf'),
                    'OpenSans-Light': require('./assets/fonts/OpenSans-Light.ttf'),
                });

                await checkAuth();
            } catch (e) {
                console.warn(e);
            } finally {
                setAppIsReady(true);
            }
        }

        prepare();
    }, []);

    useEffect(() => {
        if (appIsReady) {
            SplashScreen.hideAsync();
        }
    }, [appIsReady]);

    if (!appIsReady) {
        return null;
    }

    return (
        <QueryClientProvider client={queryClient}>
            <PaperProvider theme={theme}>
                <NavigationContainer ref={navigationRef}>
                    <AppNavigator />
                </NavigationContainer>
            </PaperProvider>
        </QueryClientProvider>
    );
}
