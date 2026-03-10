import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export const useHaptics = () => {
    const triggerLight = () => {
        try {
            if (Platform.OS !== 'web') {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
        } catch (e) {
            // Silently ignore if not supported or error
        }
    };

    const triggerMedium = () => {
        try {
            if (Platform.OS !== 'web') {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            }
        } catch (e) {
            // Silently ignore
        }
    };

    const triggerSuccess = () => {
        try {
            if (Platform.OS !== 'web') {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
        } catch (e) {
            // Silently ignore
        }
    };

    return { triggerLight, triggerMedium, triggerSuccess };
};
