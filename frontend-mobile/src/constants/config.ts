import { Platform } from 'react-native'

/**
 * API Configuration
 *
 * Priority order for the API base URL:
 *   1. EXPO_PUBLIC_API_URL  — set this in your .env file at the Expo project root
 *      Example for physical device on your LAN:
 *        EXPO_PUBLIC_API_URL=http://192.168.1.X:8080/api
 *   2. Android emulator default — 10.0.2.2 maps to the host machine's localhost
 *   3. iOS Simulator / web — localhost
 *
 * To switch between dev environments, only update the .env file.
 * Never hardcode an IP address here.
 */
const getBaseUrl = (): string => {
    // 1. Prefer the explicit environment variable (works for all platforms & devices)
    const envUrl = process.env.EXPO_PUBLIC_API_URL

    // A released app talks to the server over HTTPS or not at all
    if (!__DEV__ && !envUrl?.startsWith('https://')) {
        throw new Error('EXPO_PUBLIC_API_URL doit être une adresse https:// dans une version publiée')
    }

    if (envUrl) {
        return envUrl
    }

    // 2. Web frontend (served by Vite proxy, which forwards /api to backend)
    if (Platform.OS === 'web') {
        return 'http://localhost:8080/api'
    }

    // 3. Android Emulator — 10.0.2.2 is the special alias for host machine localhost
    if (Platform.OS === 'android') {
        return 'http://10.0.2.2:8080/api'
    }

    // 4. iOS Simulator or fallback
    return 'http://localhost:8080/api'
}

export const API_URL = getBaseUrl()


/**
 * Quick setup for physical device testing:
 * 1. Find your machine's local IP:  macOS → System Settings → Wi-Fi → Details
 * 2. In frontend-mobile/.env (create if missing), add:
 *      EXPO_PUBLIC_API_URL=http://<YOUR_IP>:8080/api
 * 3. Restart Expo (npx expo start --clear)
 */
