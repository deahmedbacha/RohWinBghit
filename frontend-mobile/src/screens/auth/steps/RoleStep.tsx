import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Image, ImageSourcePropType, Animated } from 'react-native';
import { spacing, radius, shadows, typography, animation as animations } from '../../../constants/theme';
import { useTheme } from '../../../context/ThemeContext';
import { Typography, Card } from '../../../components/index';
import { useHaptics } from '../../../hooks/useHaptics';
import { Role } from './types';

interface RoleStepProps {
    selectedRole: Role;
    onSelectRole: (role: Role) => void;
}

const RoleCard: React.FC<{ role: Exclude<Role, null>; iconSource: ImageSourcePropType; title: string; subtitle: string; isSelected: boolean; onSelect: () => void; delay: number }> = ({ role, iconSource, title, subtitle, isSelected, onSelect, delay }) => {
    const { colors } = useTheme();
    const { triggerMedium } = useHaptics();
    const opacity = useRef(new Animated.Value(0)).current;
    const translateY = useRef(new Animated.Value(40)).current;
    const scale = useRef(new Animated.Value(1)).current;
    const borderColor = isSelected ? colors.primary : colors.border;
    const bgColor = isSelected ? colors.primary + '15' : colors.surface;

    useEffect(() => {
        const timer = setTimeout(() => {
            Animated.parallel([
                Animated.spring(opacity, { toValue: 1, useNativeDriver: true, tension: 40, friction: 7 }),
                Animated.spring(translateY, { toValue: 0, useNativeDriver: true, tension: 40, friction: 7 }),
            ]).start();
        }, delay);
        return () => clearTimeout(timer);
    }, [delay]);

    return (
        <Pressable onPress={() => {
            triggerMedium();
            Animated.sequence([
                Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, tension: 400, friction: 20 }),
                Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 40, friction: 7 }),
            ]).start();
            onSelect();
        }} style={styles.cardPressable}>
            <Animated.View style={[
                styles.roleCard,
                {
                    backgroundColor: bgColor,
                    borderColor: borderColor,
                    borderWidth: 2,
                    opacity,
                    transform: [{ translateY }, { scale }],
                    ...(isSelected ? { ...shadows.md, shadowColor: colors.primary, shadowOpacity: 0.15 } : {}),
                }
            ]}>
                <View style={[styles.iconContainer, { backgroundColor: colors.background }]}>
                    <Image source={iconSource} style={styles.roleIconImage} resizeMode="cover" />
                </View>
                <Typography variant="h3" style={[styles.roleTitle, { color: isSelected ? colors.primary : colors.textPrimary }]}>{title}</Typography>
                <Typography variant="body" style={[styles.roleSubtitle, { color: colors.textSecondary }]}>{subtitle}</Typography>
                {isSelected && (
                    <View style={[styles.checkBadge, { backgroundColor: colors.primary }]}>
                        <Typography style={{ color: colors.white, fontSize: 12, fontWeight: 'bold' }}>✓</Typography>
                    </View>
                )}
            </Animated.View>
        </Pressable>
    );
};

const RoleStep: React.FC<RoleStepProps> = ({ selectedRole, onSelectRole }) => {
    const { colors } = useTheme();
    const titleOpacity = useRef(new Animated.Value(0)).current;
    const titleTranslateY = useRef(new Animated.Value(20)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.spring(titleOpacity, { toValue: 1, useNativeDriver: true, tension: 40, friction: 7 }),
            Animated.spring(titleTranslateY, { toValue: 0, useNativeDriver: true, tension: 40, friction: 7 }),
        ]).start();
    }, []);

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Animated.View style={{ opacity: titleOpacity, transform: [{ translateY: titleTranslateY }] }}>
                <Typography variant="h1" style={{ color: colors.textPrimary, textAlign: 'center', marginBottom: spacing.xxxl }}>Je suis...</Typography>
            </Animated.View>
            <View style={styles.cardsContainer}>
                <RoleCard role="passenger" iconSource={require('../../../Image/pasenger_icon.jpg')} title="Passager" subtitle="Réserve des trajets · Suivi temps réel" isSelected={selectedRole === 'passenger'} onSelect={() => onSelectRole('passenger')} delay={200} />
                <RoleCard role="driver" iconSource={require('../../../Image/driver_icon.jpg')} title="Chauffeur" subtitle="Gagne de l'argent · Horaires flexibles" isSelected={selectedRole === 'driver'} onSelect={() => onSelectRole('driver')} delay={350} />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, paddingHorizontal: spacing.xxl, paddingTop: spacing.huge },
    cardsContainer: { flexDirection: 'column', gap: spacing.lg, marginBottom: spacing.xxxl },
    cardPressable: { width: '100%' },
    roleCard: { height: 240, borderRadius: radius.xl, padding: spacing.lg, alignItems: 'center', justifyContent: 'center', position: 'relative' },
    iconContainer: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg, overflow: 'hidden' },
    roleIconImage: { width: '100%', height: '100%' },
    roleTitle: { marginBottom: spacing.sm, fontSize: 22 },
    roleSubtitle: { textAlign: 'center', fontSize: 15 },
    checkBadge: { position: 'absolute', top: spacing.md, right: spacing.md, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    checkIcon: { color: '#FFF', fontSize: 14, fontWeight: '700' },
});

export default RoleStep;
