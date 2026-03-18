import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Image, ImageSourcePropType } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, interpolateColor } from 'react-native-reanimated';
import { colors, shadows, radius, typography, spacing, animation as animations } from '../../../constants/theme';
import { useHaptics } from '../../../hooks/useHaptics';
import { Role } from './types';

interface RoleStepProps {
    selectedRole: Role;
    onSelectRole: (role: Role) => void;
}

const RoleCard: React.FC<{ role: Exclude<Role, null>; iconSource: ImageSourcePropType; title: string; subtitle: string; isSelected: boolean; onSelect: () => void; delay: number }> = ({ role, iconSource, title, subtitle, isSelected, onSelect, delay }) => {
    const { triggerMedium } = useHaptics();
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(40);
    const scale = useSharedValue(1);
    const borderProgress = useSharedValue(0);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withSpring(1, animations.springs.gentle);
            translateY.value = withSpring(0, animations.springs.gentle);
        }, delay);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        borderProgress.value = withTiming(isSelected ? 1 : 0, { duration: 150 });
    }, [isSelected]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: translateY.value }, { scale: scale.value }] as any,
        backgroundColor: interpolateColor(borderProgress.value, [0, 1], [colors.surface, colors.primaryLighter]),
        borderColor: interpolateColor(borderProgress.value, [0, 1], [colors.primaryLighter, colors.primary]),
        ...(!isSelected ? {} : { shadowColor: colors.primary, shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 4 }, elevation: 8 }),
    }));

    return (
        <Pressable onPress={() => {
            triggerMedium();
            scale.value = withSpring(0.97, { stiffness: 400, damping: 20 }, (f) => {
                if (f) scale.value = withSpring(1, animations.springs.gentle);
            });
            onSelect();
        }} style={styles.cardPressable}>
            <Animated.View style={[styles.roleCard, animatedStyle, { borderWidth: 2 }]}>
                <View style={styles.iconContainer}>
                    <Image source={iconSource} style={styles.roleIconImage} resizeMode="cover" />
                </View>
                <Text style={[typography.h3, styles.roleTitle]}>{title}</Text>
                <Text style={[typography.caption, styles.roleSubtitle]}>{subtitle}</Text>
                {isSelected && <View style={styles.checkBadge}><Text style={styles.checkIcon}>✓</Text></View>}
            </Animated.View>
        </Pressable>
    );
};

const RoleStep: React.FC<RoleStepProps> = ({ selectedRole, onSelectRole }) => {
    const titleOpacity = useSharedValue(0);
    const titleTranslateY = useSharedValue(20);

    useEffect(() => {
        titleOpacity.value = withSpring(1, animations.springs.gentle);
        titleTranslateY.value = withSpring(0, animations.springs.gentle);
    }, []);

    const titleStyle = useAnimatedStyle(() => ({ opacity: titleOpacity.value, transform: [{ translateY: titleTranslateY.value }] }));

    return (
        <View style={styles.container}>
            <Animated.Text style={[typography.h1, styles.title, titleStyle]}>Je suis...</Animated.Text>
            <View style={styles.cardsContainer}>
                <RoleCard role="passenger" iconSource={require('../../../Image/pasenger_icon.jpg')} title="Passager" subtitle="Réserve des trajets · Suivi temps réel" isSelected={selectedRole === 'passenger'} onSelect={() => onSelectRole('passenger')} delay={200} />
                <RoleCard role="driver" iconSource={require('../../../Image/driver_icon.jpg')} title="Chauffeur" subtitle="Gagne de l'argent · Horaires flexibles" isSelected={selectedRole === 'driver'} onSelect={() => onSelectRole('driver')} delay={350} />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.xxl, paddingTop: spacing.huge },
    title: { color: colors.textPrimary, textAlign: 'center', marginBottom: spacing.xxxl },
    cardsContainer: { flexDirection: 'column', gap: spacing.lg, marginBottom: spacing.xxxl },
    cardPressable: { width: '100%' },
    roleCard: { height: 240, borderRadius: radius.xl, padding: spacing.lg, alignItems: 'center', justifyContent: 'center', position: 'relative' },
    iconContainer: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg, ...shadows.sm, overflow: 'hidden' },
    roleIconImage: { width: '100%', height: '100%' },
    roleTitle: { color: colors.textPrimary, marginBottom: spacing.sm, fontSize: 22 },
    roleSubtitle: { color: colors.textSecondary, textAlign: 'center', fontSize: 15 },
    checkBadge: { position: 'absolute', top: spacing.md, right: spacing.md, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
    checkIcon: { color: colors.white, fontSize: 14, fontWeight: '700' },
});

export default RoleStep;
