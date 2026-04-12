import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Alert, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { Typography, Button } from '../../components/index';
import { spacing } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import { Lock, Fingerprint } from 'lucide-react-native';

const BG_COLOR = '#0A0A0A';
const PRIMARY_COLOR = '#22c55e';
const TEXT_PRIMARY = '#F8FAFC';

export const LoginScreen = () => {
    const navigation = useNavigation<any>();
    const { login, user, accessToken, refreshToken, logout } = useAuthStore();
    const [isBiometricEnabled, setIsBiometricEnabled] = useState(false);
    const [isAuthenticating, setIsAuthenticating] = useState(false);

    useEffect(() => {
        checkBiometrics();
    }, []);

    const checkBiometrics = async () => {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        const enabledSetting = await SecureStore.getItemAsync('biometricEnabled');
        
        if (hasHardware && isEnrolled && enabledSetting === 'true' && user) {
            setIsBiometricEnabled(true);
            handleBiometricAuth(); // Auto prompt when screen opens
        }
    };

    const handleBiometricAuth = async () => {
        try {
            setIsAuthenticating(true);
            const result = await LocalAuthentication.authenticateAsync({
                promptMessage: 'Authentification requise',
                fallbackLabel: 'Utiliser le mot de passe',
                cancelLabel: 'Annuler',
            });

            if (result.success && user && accessToken && refreshToken) {
                // Biometrics matched! Call login from store to bypass AuthStack
                login(user, accessToken, refreshToken);
            } else {
                console.log('Biometric auth failed or cancelled');
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsAuthenticating(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: BG_COLOR }]}>
            <StatusBar barStyle="light-content" backgroundColor={BG_COLOR} />
            <View style={styles.content}>
                <View style={styles.iconContainer}>
                    <Lock size={60} color={PRIMARY_COLOR} />
                </View>
                <Typography variant="h2" style={{ color: TEXT_PRIMARY, marginBottom: spacing.md, textAlign: 'center' }}>
                    Bienvenue
                </Typography>
                <Typography variant="body" style={{ color: '#94A3B8', marginBottom: spacing.xxxl, textAlign: 'center' }}>
                    Connectez-vous pour continuer
                </Typography>

                <View style={styles.buttonsContainer}>
                    {isBiometricEnabled && (
                        <Button
                            label="Se connecter avec Face ID / Touch ID"
                            onPress={handleBiometricAuth}
                            loading={isAuthenticating}
                            size="lg"
                            fullWidth
                            leftIcon={<Fingerprint size={20} color="#0A0A0A" />}
                            style={{ backgroundColor: PRIMARY_COLOR, marginBottom: spacing.lg }}
                            textStyle={{ color: '#0A0A0A', fontWeight: 'bold' }}
                        />
                    )}
                    
                    <Button
                        label={isBiometricEnabled ? "Utiliser un autre compte" : "Se connecter / S'inscrire"}
                        onPress={() => navigation.navigate('AuthFlow')}
                        size="lg"
                        fullWidth
                        variant={isBiometricEnabled ? "outline" : "primary"}
                        style={!isBiometricEnabled ? { backgroundColor: PRIMARY_COLOR } : { borderColor: '#94A3B8' }}
                        textStyle={!isBiometricEnabled ? { color: '#0A0A0A', fontWeight: 'bold' } : { color: TEXT_PRIMARY }}
                    />
                </View>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { flex: 1, justifyContent: 'center', padding: spacing.xxl },
    iconContainer: {
        width: 120, height: 120, borderRadius: 60,
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        alignItems: 'center', justifyContent: 'center',
        alignSelf: 'center', marginBottom: spacing.xl,
    },
    buttonsContainer: { marginTop: spacing.xl },
});

export default LoginScreen;
