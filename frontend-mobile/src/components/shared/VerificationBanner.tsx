import React, { useEffect } from 'react';
import { TouchableOpacity, StyleSheet, View, Platform } from 'react-native';
import { Shield, ChevronRight } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../../store/authStore';
import { useUserStore } from '../../store/userStore';
import { spacing, radius, fontFamilies, fontWeights, typography } from '../../constants/theme';
import { Typography } from '../common/Typography';
import { useTheme } from '../../context/ThemeContext';
import BlurBox from '../common/BlurBox';

export const VerificationBanner = () => {
    const navigation = useNavigation<any>();
    const user = useAuthStore(state => state.user);
    const { identityStatus, nextStep, refreshVerificationStatus } = useUserStore();
    const { colors, isDark } = useTheme();

    // Refresh verification status from server only once auth token is available
    // Avoids the race condition where 'user' is rehydrated from AsyncStorage before
    // 'accessToken' is loaded from SecureStore (initializeAuth is async)
    const accessToken = useAuthStore(state => state.accessToken);

    useEffect(() => {
        if (user && accessToken) {
            refreshVerificationStatus();
        }
    }, [user, accessToken]);

    // A 'pending' dossier missing a step (user backed out mid-flow) must still
    // show the banner — it's the only entry point back into the flow
    const isResumable = identityStatus === 'pending' && nextStep !== null;

    // Hide banner if verified, approved, or pending with a complete dossier
    console.log('[VerificationBanner] Rendering with identityStatus:', identityStatus, 'nextStep:', nextStep, 'user:', user?.id);
    if (!user || identityStatus === 'verified' || identityStatus === 'approved' || (identityStatus === 'pending' && !isResumable)) {
        console.log('[VerificationBanner] Hidden. returning null.');
        return null;
    }
    console.log('[VerificationBanner] Showing banner!');

    const handlePress = () => {
        navigation.navigate('Verification', { screen: 'VerificationIntro' });
    };

    const bannerText = isResumable
        ? 'Terminez votre vérification d\'identité — une étape restante !'
        : 'Vérifiez votre compte pour débloquer toutes les fonctionnalités !';

    return (
        <TouchableOpacity
            onPress={handlePress}
            activeOpacity={0.85}
            style={styles.wrapper}
        >
            <BlurBox
                intensity={40}
                tint={isDark ? 'dark' : 'light'}
                fallbackColor={isDark ? 'rgba(30, 20, 8, 0.85)' : 'rgba(255, 243, 224, 0.92)'}
                style={styles.container}
            >
                {/* Amber left accent stripe */}
                <View style={styles.accentStripe} />

                <View style={styles.content}>
                    <View style={styles.iconWrap}>
                        <Shield size={18} color="#F59E0B" />
                    </View>
                    <Typography
                        variant="label"
                        style={[styles.text, { color: isDark ? '#FDE68A' : '#92400E' }]}
                        numberOfLines={2}
                    >
                        {bannerText}
                    </Typography>
                    <View style={[styles.arrowBtn, { backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : 'rgba(245,158,11,0.12)' }]}>
                        <ChevronRight size={16} color="#F59E0B" />
                    </View>
                </View>
            </BlurBox>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        marginHorizontal: spacing.sp5,
        marginTop: spacing.sp3,
        marginBottom: spacing.sp2,
    },
    container: {
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: 'rgba(245, 158, 11, 0.25)',
        overflow: 'hidden',
        ...Platform.select({
            ios: {
                shadowColor: '#F59E0B',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.12,
                shadowRadius: 8,
            },
            android: { elevation: 3 },
        }),
    },
    accentStripe: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 3,
        backgroundColor: '#F59E0B',
        borderTopLeftRadius: radius.lg,
        borderBottomLeftRadius: radius.lg,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.sp3,
        paddingHorizontal: spacing.sp4,
        paddingLeft: spacing.sp5,
    },
    iconWrap: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: 'rgba(245, 158, 11, 0.12)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: spacing.sp3,
    },
    text: {
        flex: 1,
        fontFamily: fontFamilies.primary,
        fontSize: 13,
        fontWeight: fontWeights.bold,
        lineHeight: 18,
    },
    arrowBtn: {
        width: 30,
        height: 30,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: spacing.sp2,
    },
});
