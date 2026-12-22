import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Pressable, Image, ImageSourcePropType, ImageStyle, ViewStyle, Dimensions } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    withDelay,
    Easing,
    cancelAnimation,
    withSequence,
    interpolateColor,
    withRepeat
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, shadows } from '../../../constants/theme';
import { useTheme } from '../../../context/ThemeContext';
import { Typography, Button } from '../../../components/index';
import { useHaptics } from '../../../hooks/useHaptics';
import { Role } from './types';
import { Fonts } from '../../../constants/fonts';

const { width } = Dimensions.get('window');

interface RoleStepProps {
    selectedRole: Role;
    onSelectRole: (role: Role) => void;
}

const RoleCard: React.FC<{ 
    role: Exclude<Role, null>; 
    iconSource: ImageSourcePropType; 
    title: string; 
    subtitle: string; 
    isSelected: boolean; 
    onSelect: () => void; 
    delay: number;
    iconName: keyof typeof Ionicons.glyphMap;
}> = ({ role, iconSource, title, subtitle, isSelected, onSelect, delay, iconName }) => {
    const { colors } = useTheme();
    const { triggerMedium } = useHaptics();
    
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(40);
    const scale = useSharedValue(1);
    
    // Animate selection state
    const selectionScale = useSharedValue(isSelected ? 1 : 0);
    const borderGlow = useSharedValue(isSelected ? 1 : 0);

    useEffect(() => {
        const timer = setTimeout(() => {
            opacity.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
            translateY.value = withSpring(0, { damping: 20, stiffness: 90 });
        }, delay);
        return () => {
            clearTimeout(timer);
            cancelAnimation(opacity);
            cancelAnimation(translateY);
        };
    }, [delay]);

    useEffect(() => {
        selectionScale.value = withSpring(isSelected ? 1 : 0, { damping: 15, stiffness: 120 });
        borderGlow.value = withTiming(isSelected ? 1 : 0, { duration: 300 });
    }, [isSelected]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: translateY.value }, { scale: scale.value }] as ViewStyle['transform'],
    }));

    const cardAnimatedStyle = useAnimatedStyle(() => ({
        borderColor: interpolateColor(
            borderGlow.value,
            [0, 1],
            ['#222222', '#1A7A3C']
        ),
        shadowColor: 'rgba(26,122,60,0.5)',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: borderGlow.value,
        shadowRadius: borderGlow.value * 20,
        elevation: borderGlow.value * 10,
    }));

    const checkmarkStyle = useAnimatedStyle(() => ({
        transform: [{ scale: selectionScale.value }],
        opacity: borderGlow.value,
    }));

    const handlePressIn = () => {
        scale.value = withSpring(0.97, { damping: 20, stiffness: 200 });
    };

    const handlePressOut = () => {
        scale.value = withSpring(isSelected ? 1.03 : 1, { damping: 20, stiffness: 200 });
    };

    useEffect(() => {
        if (isSelected) {
            scale.value = withSpring(1.03, { damping: 20, stiffness: 200 });
        } else {
            scale.value = withSpring(1, { damping: 20, stiffness: 200 });
        }
    }, [isSelected]);

    return (
        <Pressable 
            onPress={() => {
                triggerMedium();
                onSelect();
            }} 
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={styles.cardPressable}
        >
            <Animated.View style={[styles.roleCard, cardAnimatedStyle, animatedStyle]}>
                <LinearGradient
                    colors={['#1a1a1a', '#111111']}
                    style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
                />
                
                <View style={styles.imageContainer}>
                    <Image source={iconSource} style={styles.roleIconImage as ImageStyle} resizeMode="cover" />
                </View>
                
                <View style={styles.textContainer}>
                    <Typography style={styles.roleTitle}>
                        {title}
                    </Typography>
                    <Typography style={styles.roleSubtitle} numberOfLines={2}>
                        {subtitle}
                    </Typography>
                </View>
                
                <Animated.View style={[styles.checkBadge, checkmarkStyle]}>
                    <Ionicons name="checkmark-sharp" size={16} color="#FFFFFF" />
                </Animated.View>
            </Animated.View>
        </Pressable>
    );
};

const RoleStep: React.FC<RoleStepProps> = ({ selectedRole: initialRole, onSelectRole }) => {
    const { colors } = useTheme();
    const [localRole, setLocalRole] = useState<Role>(initialRole);
    
    const titleOpacity = useSharedValue(0);
    const titleTranslateY = useSharedValue(20);

    useEffect(() => {
        titleOpacity.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) });
        titleTranslateY.value = withSpring(0, { damping: 20, stiffness: 90 });
    }, []);

    const titleStyle = useAnimatedStyle(() => ({
        opacity: titleOpacity.value,
        transform: [{ translateY: titleTranslateY.value }]
    }));

    const handleContinue = () => {
        if (localRole) {
            onSelectRole(localRole);
        }
    };

    return (
        <View style={styles.container}>
            {/* Subtle radial glow effect behind cards */}
            <View style={styles.backgroundGlow} />

            <Animated.View style={[titleStyle, styles.headerContainer]}>
                <Typography style={styles.mainTitle}>
                    Je suis...
                </Typography>
                <Typography style={styles.subTitle}>
                    Choisissez votre rôle pour personnaliser votre expérience
                </Typography>
            </Animated.View>

            <View style={styles.cardsContainer}>
                <RoleCard 
                    role="passenger" 
                    iconSource={require('../../../Image/Passenger.png')} 
                    iconName="person"
                    title="Passager" 
                    subtitle="Réservez des trajets et suivez-les" 
                    isSelected={localRole === 'passenger'} 
                    onSelect={() => setLocalRole('passenger')} 
                    delay={200} 
                />
                <RoleCard 
                    role="driver" 
                    iconSource={require('../../../Image/Driver.png')} 
                    iconName="car"
                    title="Chauffeur" 
                    subtitle="Partagez vos frais, horaires flexibles" 
                    isSelected={localRole === 'driver'} 
                    onSelect={() => setLocalRole('driver')} 
                    delay={400} 
                />
            </View>

            <Animated.View style={[titleStyle, styles.bottomArea]}>
                <Pressable
                    style={[
                        styles.continueBtn,
                        { opacity: localRole ? 1 : 0.4 }
                    ]}
                    disabled={!localRole}
                    onPress={handleContinue}
                >
                    <Typography style={styles.continueBtnText}>Continuer →</Typography>
                </Pressable>
                <Typography style={styles.footerText}>
                    Vous pourrez changer de rôle plus tard depuis vos paramètres
                </Typography>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { 
        flex: 1, 
        paddingHorizontal: spacing.xl, 
        paddingTop: spacing.lg,
        backgroundColor: '#0a0a0a',
    },
    backgroundGlow: {
        position: 'absolute',
        top: '30%',
        left: '50%',
        transform: [{ translateX: -150 }, { translateY: -150 }],
        width: 300,
        height: 300,
        borderRadius: 150,
        backgroundColor: 'rgba(26,122,60,0.05)',
        shadowColor: 'rgba(26,122,60,0.5)',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.1,
        shadowRadius: 100,
        elevation: 0,
    },
    headerContainer: {
        alignItems: 'center',
        marginBottom: 40,
    },
    mainTitle: { 
        color: 'white', 
        fontFamily: Fonts.bold, 
        fontSize: 40,
        lineHeight: 50,
        textAlign: 'center',
        textShadowColor: 'rgba(26,122,60,0.3)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 10,
    },
    subTitle: {
        color: '#A0A0A0',
        fontSize: 14,
        textAlign: 'center',
        marginTop: 8,
        maxWidth: '80%',
        lineHeight: 20,
    },
    cardsContainer: { 
        flexDirection: 'row', 
        justifyContent: 'space-between',
        width: '100%',
        marginBottom: spacing.xxxl,
    },
    cardPressable: { 
        width: '47%',
    },
    roleCard: { 
        height: 300,
        borderRadius: 20, 
        borderWidth: 3,
        borderColor: '#222222',
        overflow: 'hidden',
    },
    imageContainer: {
        width: '100%',
        height: '65%',
        position: 'relative',
    },
    roleIconImage: { 
        width: '100%', 
        height: '100%',
    },
    badgeIcon: {
        position: 'absolute',
        bottom: 8,
        right: 8,
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: '#1A7A3C',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#111111',
    },
    textContainer: {
        padding: 12,
        alignItems: 'center',
        height: '40%',
        justifyContent: 'center',
    },
    roleTitle: { 
        color: 'white',
        fontFamily: Fonts.bold,
        fontSize: 20,
        marginBottom: 4,
    },
    roleSubtitle: { 
        color: '#888888',
        textAlign: 'center', 
        fontSize: 12,
        lineHeight: 16,
    },
    checkBadge: { 
        position: 'absolute', 
        top: 12, 
        right: 12, 
        width: 24, 
        height: 24, 
        borderRadius: 12, 
        backgroundColor: '#1A7A3C',
        alignItems: 'center', 
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 5,
    },
    bottomArea: {
        marginTop: 'auto',
        alignItems: 'center',
        paddingBottom: spacing.xl,
    },
    continueBtn: {
        height: 56,
        borderRadius: 14,
        width: '100%',
        backgroundColor: '#1A7A3C',
        justifyContent: 'center',
        alignItems: 'center',
    },
    continueBtnText: {
        color: '#FFFFFF',
        fontFamily: Fonts.bold,
        fontSize: 16,
    },
    footerText: {
        color: '#666666',
        fontSize: 11,
        marginTop: 16,
        textAlign: 'center',
    }
});

export default RoleStep;
