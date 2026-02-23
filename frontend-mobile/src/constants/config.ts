import { Platform } from 'react-native'

/**
 * API Configuration
 * 
 * For Web: localhost:5001
 * For Android Emulator: 10.0.2.2:5001
 * For Web: localhost:8080
 * For Android Emulator: 10.0.2.2:8080
 * For iOS Simulator: localhost:8080
 * For Physical Device: Use YOUR_MACHINE_IP:8080
 */

const getBaseUrl = () => {
    if (Platform.OS === 'web') {
        return 'http://localhost:8080/api'
    }

    // Utilisation de l'adresse IP locale de ton Mac pour que ton vrai téléphone Android
    // puisse communiquer avec ton serveur backend en Wi-Fi.
    return 'http://192.168.1.3:8080/api'
}

export const API_URL = getBaseUrl()
