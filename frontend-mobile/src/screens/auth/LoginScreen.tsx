import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  TextInput,
  TouchableOpacity,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Text,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import * as Haptics from 'expo-haptics';
import { authApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const { height } = Dimensions.get('window');

// ─── 6 cases OTP (même composant que RegisterScreen) ─────────────────────────
const OtpInput = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) => {
  const inputRef = useRef<TextInput>(null);
  const digits = value.padEnd(6, ' ').split('');

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={() => inputRef.current?.focus()}
      style={styles.otpRow}
    >
      {digits.map((d, i) => (
        <View
          key={i}
          style={[
            styles.otpBox,
            i === value.length && styles.otpBoxActive,
            d.trim() !== '' && styles.otpBoxFilled,
          ]}
        >
          <Text style={styles.otpDigit}>{d.trim()}</Text>
          {i === value.length && <View style={styles.otpCursor} />}
        </View>
      ))}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^0-9]/g, '').slice(0, 6))}
        keyboardType="number-pad"
        maxLength={6}
        autoFocus
        style={styles.otpHiddenInput}
        caretHidden
      />
    </TouchableOpacity>
  );
};

// ─── Écran principal ──────────────────────────────────────────────────────────
const LoginScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const mode = route.params?.mode ?? 'passenger';

  const login = useAuthStore((s) => s.login);
  const logout = useAuthStore((s) => s.logout);

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [isLoading, setIsLoading] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  const slideAnim = useRef(new Animated.Value(50)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  }, []);

  // Countdown quand on passe à l'étape OTP
  useEffect(() => {
    if (step !== 'otp') return;
    setCountdown(60);
    setCanResend(false);
    const t = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) { clearInterval(t); setCanResend(true); return 0; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [step]);

  // ── Envoyer OTP ──────────────────────────────────────────────────────────
  const handleSendOtp = async () => {
    const cleaned = phone.replace(/[\s-]/g, '');
    if (cleaned.length < 8) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Numéro invalide', 'Entrez un numéro valide (ex: 770123456)');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsLoading(true);
    try {
      await authApi.sendOtp(cleaned);
      setStep('otp');
    } catch (error: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Erreur', error.response?.data?.message || error.message || "Impossible d'envoyer le code");
    } finally {
      setIsLoading(false);
    }
  };

  // ── Vérifier OTP ─────────────────────────────────────────────────────────
  const handleVerifyOtp = async () => {
    if (otp.length !== 6) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsLoading(true);
    try {
      const response = await authApi.verifyOtp(phone.replace(/[\s-]/g, ''), otp);
      const { user, accessToken, refreshToken } = response.data.data;

      // ── Vérification du rôle ────────────────────────────────────────────
      if (user.role !== mode && user.role !== 'admin') {
        const message = mode === 'driver'
          ? "Ce numéro est enregistré comme Passager.\nUtilisez l'espace Passager."
          : "Ce numéro est enregistré comme Chauffeur.\nUtilisez l'espace Chauffeur.";

        Alert.alert('Mauvais espace', message, [
          { text: 'Aller au bon espace', onPress: () => navigation.replace('Login', { mode: user.role }) },
          { text: 'Annuler', style: 'cancel', onPress: () => { setOtp(''); setStep('phone'); } },
        ]);
        return;
      }

      login(user, accessToken, refreshToken);

      // Profil incomplet → compléter
      if (!user.firstName || user.firstName === 'Utilisateur') {
        navigation.replace('Register', { mode, phone: phone.replace(/[\s-]/g, '') });
      }

    } catch (error: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Code incorrect', error.response?.data?.message || error.message || 'Vérifiez et réessayez');
      setOtp('');
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-submit à 6 chiffres
  useEffect(() => {
    if (otp.length === 6 && step === 'otp' && !isLoading) {
      handleVerifyOtp();
    }
  }, [otp]);

  // ─── Rendu ────────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <LinearGradient
        colors={colors.primaryGradient as [string, string]}
        style={styles.hero}
      >
        <View style={styles.heroContent}>
          <Typography variant="hero" color={colors.textWhite} align="center">
            {mode === 'driver' ? '🚗 Espace Chauffeur' : '🧍 Espace Passager'}
          </Typography>
          <Typography variant="body" color={colors.textWhite} align="center" style={styles.tagline}>
            Connexion sécurisée sans mot de passe
          </Typography>
        </View>
      </LinearGradient>

      <Animated.View
        style={[styles.card, { opacity: opacityAnim, transform: [{ translateY: slideAnim }] }]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.formContainer}
        >
          <Typography variant="sectionTitle" style={styles.welcomeText}>
            {step === 'phone' ? 'Bienvenue' : 'Vérification'}
          </Typography>
          <Typography variant="body" color={colors.textSecondary} style={styles.subtitle}>
            {step === 'phone'
              ? 'Entrez votre numéro pour recevoir un code'
              : `Code envoyé au +213${phone.replace(/[\s-]/g, '')}`}
          </Typography>

          {step === 'phone' ? (
            // ── Saisie numéro ──────────────────────────────────────────────
            <View style={styles.inputGroup}>
              <Typography variant="captionBold" color={colors.textSecondary} style={styles.label}>
                Téléphone
              </Typography>
              <View style={styles.phoneRow}>
                <View style={styles.countryCode}>
                  <Text style={styles.flag}>🇩🇿</Text>
                  <Text style={styles.countryCodeText}>+213</Text>
                </View>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="7 70 00 00 00"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  autoFocus
                  placeholderTextColor="#94A3B8"
                />
              </View>
            </View>
          ) : (
            // ── Saisie OTP (6 cases) ──────────────────────────────────────
            <View style={styles.inputGroup}>
              <Text style={{ fontSize: 44, textAlign: 'center', marginBottom: 12 }}>✉️</Text>
              <OtpInput value={otp} onChange={setOtp} />
              {isLoading && (
                <Text style={{ textAlign: 'center', color: colors.primary, marginTop: 8 }}>
                  Vérification...
                </Text>
              )}
              <View style={styles.resendRow}>
                {canResend ? (
                  <TouchableOpacity onPress={() => { setOtp(''); handleSendOtp(); }}>
                    <Text style={styles.resendLink}>Renvoyer le code</Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.countdownText}>انتظر {countdown}</Text>
                )}
              </View>
            </View>
          )}

          {step === 'phone' && (
            <Button
              title="Continuer"
              onPress={handleSendOtp}
              loading={isLoading}
              style={styles.loginButton}
            />
          )}

          {step === 'otp' && (
            <Button
              title="Modifier le numéro"
              onPress={() => { setOtp(''); setStep('phone'); }}
              variant="ghost"
            />
          )}

          {step === 'phone' && (
            <View style={styles.registerLink}>
              <Typography variant="caption" color={colors.textSecondary}>
                Pas encore de compte ?{' '}
              </Typography>
              <TouchableOpacity onPress={() => navigation.navigate('Register', { mode })}>
                <Typography variant="captionBold" color={colors.primary}>
                  S'inscrire
                </Typography>
              </TouchableOpacity>
            </View>
          )}
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundLight },
  hero: { height: height * 0.38, justifyContent: 'center', alignItems: 'center' },
  heroContent: { paddingHorizontal: spacing.xl, paddingBottom: 40 },
  tagline: { marginTop: spacing.sm, opacity: 0.9 },
  card: {
    flex: 1,
    marginTop: -40,
    backgroundColor: colors.backgroundCard,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    ...shadows.lg,
  },
  formContainer: { flex: 1 },
  welcomeText: { marginBottom: spacing.xs },
  subtitle: { marginBottom: spacing.xl },
  inputGroup: { marginBottom: spacing.lg },
  label: { marginBottom: spacing.xs },

  // Phone
  phoneRow: { flexDirection: 'row', gap: 10 },
  countryCode: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: '#F8FAFC',
    gap: 6,
  },
  flag: { fontSize: 18 },
  countryCodeText: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  phoneInput: {
    flex: 1,
    height: 56,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: 2,
  },

  // OTP cases
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 16,
  },
  otpBox: {
    width: 46,
    height: 56,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  otpBoxActive: { borderColor: colors.primary, borderWidth: 2, backgroundColor: '#FFF' },
  otpBoxFilled: { borderColor: colors.primary, backgroundColor: '#FFF' },
  otpDigit: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
  otpCursor: { position: 'absolute', width: 2, height: 24, backgroundColor: colors.primary },
  otpHiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  resendRow: { alignItems: 'center', marginTop: 12 },
  resendLink: { fontSize: 14, color: colors.primary, fontWeight: '600' },
  countdownText: { fontSize: 14, color: colors.textSecondary },

  loginButton: { marginTop: spacing.sm, marginBottom: spacing.md },
  registerLink: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.lg },
});

export default LoginScreen;
