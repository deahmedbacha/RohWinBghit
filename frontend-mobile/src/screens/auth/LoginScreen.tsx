import React, { useEffect, useState } from 'react';
import {
    View,
    StyleSheet,
    StatusBar,
    Dimensions,
    Image,
    TouchableOpacity,
    Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { useNavigation } from '@react-navigation/native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    cancelAnimation,
    FadeInUp,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { Fonts } from '../../constants/fonts';

const { width: SW, height: SH } = Dimensions.get('window');

const C = {
    bg:       '#101413',
    primary:  '#8cd7a5',
    onSurface:'#e0e3e1',
    onSurfaceVar: '#bfc9bf',
};

export const LoginScreen = () => {
    const nav = useNavigation<any>();
    const { login, user, accessToken, refreshToken } = useAuthStore();
    const [bioAvail, setBioAvail] = useState(false);

    useEffect(() => { checkBio(); }, []);

    const checkBio = async () => {
        const hw   = await LocalAuthentication.hasHardwareAsync();
        const enrl = await LocalAuthentication.isEnrolledAsync();
        const pref = await SecureStore.getItemAsync('biometricEnabled');
        if (hw && enrl && pref === 'true' && user) { setBioAvail(true); handleBio(); }
    };

    const handleBio = async () => {
        try {
            const r = await LocalAuthentication.authenticateAsync({
                promptMessage: 'Authentification requise',
                fallbackLabel: 'Utiliser le mot de passe',
                cancelLabel: 'Annuler',
            });
            if (r.success && user && accessToken && refreshToken) login(user, accessToken, refreshToken);
        } catch (e) { console.error(e); }
    };

    // Text entrance
    const textOp = useSharedValue(0);
    const textY  = useSharedValue(12);
    useEffect(() => {
        const t = setTimeout(() => {
            textOp.value = withSpring(1, { damping: 20, stiffness: 80 });
            textY.value  = withSpring(0, { damping: 20, stiffness: 80 });
        }, 400);
        return () => { clearTimeout(t); cancelAnimation(textOp); cancelAnimation(textY); };
    }, []);
    const textAnim = useAnimatedStyle(() => ({
        opacity: textOp.value, transform: [{ translateY: textY.value }],
    }));

    return (
        <View style={s.root}>
            <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

            {/* Background image */}
            <Image
                source={require('../../Image/screen_finale.png')}
                style={s.bgImage}
                resizeMode="cover"
            />

            {/* Gradient: transparent top → dark bottom */}
            <LinearGradient
                colors={[
                    'transparent',
                    'rgba(16,20,19,0.02)',
                    'rgba(16,20,19,0.30)',
                    'rgba(16,20,19,0.70)',
                    'rgba(16,20,19,0.92)',
                    C.bg,
                ]}
                locations={[0, 0.35, 0.55, 0.68, 0.82, 0.94]}
                style={s.bgGradient}
            />

            {/* Content */}
            <View style={s.content}>

                {/* Push text below the logo area in the background image */}
                <View style={s.topSpacer} />

                {/* Headline — sits BELOW the baked-in logo */}
                <Animated.View style={[s.headlineWrap, textAnim]}>
                    <Animated.Text style={s.headline}>
                        Votre trajet,{'\n'}notre priorité.
                    </Animated.Text>
                    <Animated.Text style={s.subheadline}>
                        La solution de covoiturage simple,{'\n'}sûre et économique en Algérie.
                    </Animated.Text>
                </Animated.View>

                {/* Spacer — lets the car image breathe */}
                <View style={{ flex: 1 }} />

                {/* CTA + Bio at bottom */}
                <View style={s.bottomArea}>
                    <Animated.View entering={FadeInUp.delay(800).duration(500).springify().damping(18)}>
                        <TouchableOpacity
                            style={s.ctaBtn}
                            activeOpacity={0.88}
                            onPress={() => nav.navigate('AuthFlow')}
                        >
                            <LinearGradient
                                colors={['#0D7A3E', '#28A960', '#5adf85']}
                                start={{ x: 0, y: 0.5 }}
                                end={{ x: 1, y: 0.5 }}
                                style={s.ctaGrad}
                            >
                                <Animated.Text style={s.ctaLabel}>
                                    Commencer l'aventure
                                </Animated.Text>
                                <View style={s.ctaArrowWrap}>
                                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                                </View>
                            </LinearGradient>
                        </TouchableOpacity>
                    </Animated.View>

                    {bioAvail && (
                        <Animated.View entering={FadeInUp.delay(1000).duration(400)}>
                            <TouchableOpacity style={s.bioBtn} activeOpacity={0.7} onPress={handleBio}>
                                <Ionicons name="finger-print" size={20} color={C.primary} />
                                <Animated.Text style={s.bioLabel}>Connexion rapide</Animated.Text>
                            </TouchableOpacity>
                        </Animated.View>
                    )}
                </View>
            </View>
        </View>
    );
};

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg },
    bgImage: { ...StyleSheet.absoluteFillObject, width: SW, height: SH },
    bgGradient: { ...StyleSheet.absoluteFillObject },

    content: {
        flex: 1,
        paddingHorizontal: 24,
        paddingTop: Platform.OS === 'ios' ? 56 : 40,
        paddingBottom: Platform.OS === 'ios' ? 36 : 20,
    },

    // Pushes the text below the baked-in logo (~12% of screen)
    topSpacer: { height: SH * 0.08 },

    headlineWrap: { alignItems: 'center' },
    headline: {
        fontSize: 30, lineHeight: 38, fontFamily: Fonts.bold,
        color: '#FFFFFF', textAlign: 'center', marginBottom: 10,
        textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 14,
    },
    subheadline: {
        fontSize: 15, lineHeight: 22, fontFamily: Fonts.semiBold,
        color: 'rgba(255,255,255,0.85)', textAlign: 'center',
        textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 12,
    },

    bottomArea: { gap: 14 },

    ctaBtn: {
        borderRadius: 999, overflow: 'hidden',
        ...Platform.select({
            ios:     { shadowColor: '#28A960', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.55, shadowRadius: 24 },
            android: { elevation: 16 },
        }),
    },
    ctaGrad: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        paddingVertical: 20, paddingHorizontal: 32, gap: 12,
    },
    ctaLabel: {
        fontSize: 18, fontFamily: Fonts.bold, color: '#FFFFFF',
        letterSpacing: 0.3,
        textShadowColor: 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 4,
    },
    ctaArrowWrap: {
        width: 34, height: 34, borderRadius: 17,
        backgroundColor: 'rgba(255,255,255,0.22)',
        alignItems: 'center', justifyContent: 'center',
    },

    bioBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 8, paddingVertical: 14, borderRadius: 999,
        borderWidth: 1, borderColor: 'rgba(140,215,165,0.18)',
        backgroundColor: 'rgba(140,215,165,0.05)',
    },
    bioLabel: {
        fontSize: 15, fontFamily: Fonts.semiBold, color: C.primary,
    },
});

export default LoginScreen;
