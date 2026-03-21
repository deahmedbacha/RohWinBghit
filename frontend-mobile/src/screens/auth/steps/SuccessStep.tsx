import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, TouchableOpacity } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withDelay, cancelAnimation } from 'react-native-reanimated';
import { colors, shadows, radius, typography, spacing, animation as animations } from '../../../constants/theme';
import { useHaptics } from '../../../hooks/useHaptics';
import { Role } from './types';
import { Shield } from 'lucide-react-native';

interface SuccessStepProps {
    firstName: string;
    selectedRole: Role;
    onComplete: () => void;
    onLater: () => void;
}

const SuccessStep: React.FC<SuccessStepProps> = ({ firstName, selectedRole, onComplete, onLater }) => {
    const { triggerMedium } = useHaptics();

    const iconScale = useSharedValue(0.5);
    const iconOpacity = useSharedValue(0);
    const titleOpacity = useSharedValue(0);
    const titleTranslateY = useSharedValue(20);
    const buttonsOpacity = useSharedValue(0);
    const buttonsTranslateY = useSharedValue(20);

    useEffect(() => {
        iconScale.value = withSpring(1, { stiffness: 200, damping: 12 });
        iconOpacity.value = withSpring(1, animations.springs.gentle);

        titleOpacity.value = withDelay(150, withSpring(1, animations.springs.gentle));
        titleTranslateY.value = withDelay(150, withSpring(0, animations.springs.gentle));

        buttonsOpacity.value = withDelay(300, withSpring(1, animations.springs.gentle));
        buttonsTranslateY.value = withDelay(300, withSpring(0, animations.springs.gentle));

        return () => {
            cancelAnimation(iconScale);
            cancelAnimation(iconOpacity);
            cancelAnimation(titleOpacity);
            cancelAnimation(titleTranslateY);
            cancelAnimation(buttonsOpacity);
            cancelAnimation(buttonsTranslateY);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const iconStyle = useAnimatedStyle(() => ({
        opacity: iconOpacity.value,
        transform: [{ scale: iconScale.value }]
    }));
    const titleStyle = useAnimatedStyle(() => ({
        opacity: titleOpacity.value,
        transform: [{ translateY: titleTranslateY.value }]
    }));
    const buttonsStyle = useAnimatedStyle(() => ({
        opacity: buttonsOpacity.value,
        transform: [{ translateY: buttonsTranslateY.value }]
    }));

    return (
        <View style={styles.container}>
            <Animated.View style={[styles.iconContainer, iconStyle]}>
                <View style={styles.iconCircle}>
                    <Shield size={64} color={colors.primary} strokeWidth={1.5} />
                </View>
            </Animated.View>

            <Animated.View style={titleStyle}>
                <Text style={[typography.h1, styles.title]}>Bienvenue, {firstName} !</Text>
                <Text style={[typography.body, styles.subtitle]}>
                    Votre compte a été créé avec succès. Pour assurer la sécurité de notre communauté, nous recommandons de vérifier votre identité maintenant.
                </Text>
            </Animated.View>

            <Animated.View style={[styles.buttonsContainer, buttonsStyle]}>
                <Pressable
                    style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
                    onPress={() => { triggerMedium(); onComplete(); }}
                >
                    <Shield size={20} color="white" style={{ marginRight: spacing.sm }} />
                    <Text style={[typography.bodyBold, styles.buttonText]}>Vérifier maintenant</Text>
                </Pressable>

                <TouchableOpacity onPress={() => { triggerMedium(); onLater(); }} style={styles.laterButton}>
                    <Text style={[typography.bodyBold, { color: colors.textSecondary }]}>Plus tard</Text>
                </TouchableOpacity>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xxl },
    iconContainer: { marginBottom: spacing.xxxl },
    iconCircle: { width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(70, 201, 107, 0.1)', alignItems: 'center', justifyContent: 'center' },
    title: { color: colors.textPrimary, textAlign: 'center', marginBottom: spacing.md },
    subtitle: { color: colors.textSecondary, textAlign: 'center', lineHeight: 24, paddingHorizontal: spacing.md },
    buttonsContainer: { marginTop: 40, width: '100%', gap: spacing.md },
    button: { flexDirection: 'row', height: 56, borderRadius: radius.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.sm },
    buttonPressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
    buttonText: { color: colors.white },
    laterButton: { height: 56, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
});

export default SuccessStep;
