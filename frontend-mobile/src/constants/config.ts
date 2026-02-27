import { Platform } from 'react-native'

/**
 * API Configuration
 */

const getBaseUrl = () => {
    // Both web and mobile should talk to the actual backend Express API on 5001.
    if (Platform.OS === 'web') {
        return 'http://localhost:5001/api'
    }

    // Android emulator alias for localhost is 10.0.2.2.
    // iOS Simulator uses localhost.
    if (Platform.OS === 'android') {
        return 'http://192.168.1.2:8080/api' // Xiaomi physical device
    }

    // iOS and fallback
    return 'http://192.168.1.2:8080/api'
}

export const API_URL = getBaseUrl()
