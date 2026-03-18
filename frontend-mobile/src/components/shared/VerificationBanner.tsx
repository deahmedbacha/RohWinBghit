import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View, Platform } from 'react-native';
import { Shield, ChevronRight } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../../store/authStore';
import { useUserStore } from '../../store/userStore';
import { colors, shadows } from '../../constants/theme';

export const VerificationBanner = () => {
    const navigation = useNavigation<any>();
    const user = useAuthStore(state => state.user);
    const { identityStatus } = useUserStore();

    // Only show if user is logged in and not verified (e.g. 'unverified' or 'rejected')
    // We hide it if it's 'pending' as they are already waiting for approval.
    if (!user || identityStatus === 'verified' || identityStatus === 'pending') return null;

    const handlePress = () => {
        navigation.navigate('Verification', { screen: 'VerificationIntro' });
    };

    return (
        <TouchableOpacity
            style={styles.container}
            onPress={handlePress}
            activeOpacity={0.9}
        >
            <View style={styles.iconContainer}>
                <Shield size={18} color="#92400E" />
            </View>
            <Text style={styles.text}>
                Vérifiez votre compte pour débloquer toutes les fonctionnalités !
            </Text>
            <ChevronRight size={18} color="#92400E" />
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#B45309', // Dark Amber/Gold
        marginHorizontal: 20,
        marginTop: 10,
        marginBottom: 5,
        borderRadius: 12,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        ...shadows.md,
    },
    iconContainer: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    text: {
        flex: 1,
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
        lineHeight: 18,
    }
});
