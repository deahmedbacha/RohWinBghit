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
  ScrollView,
  Text,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { authApi, userApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import * as Haptics from 'expo-haptics';

const { width, height } = Dimensions.get('window');

// ─── 6 cases OTP séparées (style Nroho) ──────────────────────────────────────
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

// ─── Sélecteur Genre ──────────────────────────────────────────────────────────
const GenderPicker = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) => (
  <View style={styles.genderRow}>
    {[
      { key: 'male', ar: 'ذكر', fr: 'Homme' },
      { key: 'female', ar: 'أنثى', fr: 'Femme' },
    ].map((g) => (
      <TouchableOpacity
        key={g.key}
        style={[styles.genderBtn, value === g.key && styles.genderBtnActive]}
        onPress={() => onChange(g.key)}
        activeOpacity={0.8}
      >
        <Text style={[styles.genderAr, value === g.key && styles.genderTextActive]}>
          {g.ar}
        </Text>
        <Text style={[styles.genderFr, value === g.key && { color: 'rgba(255,255,255,0.75)' }]}>
          {g.fr}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
);

// ─── Écran principal ──────────────────────────────────────────────────────────
const RegisterScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const mode = route.params?.mode ?? 'passenger';
  const prefilledPhone = route.params?.phone ?? '';

  const login = useAuthStore((s) => s.login);
  const updateUser = useAuthStore((s) => s.updateUser);

  const [step, setStep] = useState<1 | 2 | 3>(prefilledPhone ? 3 : 1);
  const [isLoading, setIsLoading] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  const [phone, setPhone] = useState(prefilledPhone);
  const [otp, setOtp] = useState('');
  const [profile, setProfile] = useState({
    firstName: '',
    lastName: '',
    gender: '',
    dateOfBirth: '',
  });

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value((step - 1) / 2)).current;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: (step - 1) / 2,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [step]);

  useEffect(() => {
    if (step !== 2) return;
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

  const goToStep = (next: 1 | 2 | 3) => {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 0, duration: 120, useNativeDriver: true }),
    ]).start(() => {
      setStep(next);
      Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    });
  };

  const handleSendOtp = async () => {
    const cleaned = phone.replace(/[\s-]/g, '');
    if (cleaned.length < 9) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Numéro invalide', 'Entrez votre numéro sans le 0 initial\n(ex: 770 12 34 56)');
      return;
    }
    setIsLoading(true);
    try {
      await authApi.sendOtp(cleaned);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      goToStep(2);
    } catch (error: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Erreur', error.response?.data?.message || error.message || "Impossible d'envoyer le code");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) return;
    setIsLoading(true);
    try {
      const response = await authApi.verifyOtp(phone.replace(/[\s-]/g, ''), otp);
      const { user, accessToken, refreshToken } = response.data.data;

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      login(user, accessToken, refreshToken);

      if (!user.firstName || user.firstName === 'Utilisateur') {
        goToStep(3);
      }
    } catch (error: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Code incorrect', error.response?.data?.message || error.message || 'Vérifiez et réessayez');
      setOtp('');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (otp.length === 6 && step === 2 && !isLoading) {
      handleVerifyOtp();
    }
  }, [otp]);

  const handleCompleteProfile = async () => {
    if (!profile.firstName.trim() || !profile.lastName.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Champs requis', 'Veuillez renseigner votre nom et prénom');
      return;
    }
    setIsLoading(true);
    try {
      const { data } = await userApi.updateProfile({
        firstName: profile.firstName.trim(),
        lastName: profile.lastName.trim(),
        gender: profile.gender || undefined,
        dateOfBirth: profile.dateOfBirth || undefined,
        role: mode,
      });
      updateUser(data.data.user);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.message || error.message || 'Erreur lors de la mise à jour');
    } finally {
      setIsLoading(false);
    }
  };

  const renderStep1 = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepBadge}><Text style={styles.stepBadgeText}>1</Text></View>
      <Text style={styles.stepTitle}>رقم هاتفك</Text>
      <Text style={styles.stepSubtitle}>Entrez votre numéro algérien</Text>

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
          maxLength={10}
          autoFocus
          placeholderTextColor="#94A3B8"
        />
      </View>

      <Button
        title="التالي"
        onPress={handleSendOtp}
        loading={isLoading}
        style={styles.mainBtn}
      />
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContent}>
      <Text style={{ fontSize: 56, textAlign: 'center', marginBottom: 12 }}>✉️</Text>

      <Text style={styles.otpPhone}>+213{phone.replace(/[\s-]/g, '')}</Text>
      <Text style={styles.otpInstructions}>
        يرجى إدخال الرمز المكون من 6 أرقام الذي تم إرساله إلى رقم هاتفك.
      </Text>

      <OtpInput value={otp} onChange={setOtp} />

      {isLoading && (
        <Text style={{ textAlign: 'center', color: colors.primary, marginTop: 8 }}>
          Vérification en cours...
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

      <TouchableOpacity onPress={() => { setOtp(''); goToStep(1); }} style={styles.backLink}>
        <Text style={styles.backLinkText}>← Modifier le numéro</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStep3 = () => (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={styles.stepContent}>
        <View style={styles.stepBadge}><Text style={styles.stepBadgeText}>2</Text></View>
        <Text style={styles.stepTitle}>المعلومات الأساسية</Text>
        <Text style={styles.stepSubtitle}>
          يرجى تزويدنا بمعلوماتك الصحيحة. سيتم التحقق منها لاحقاً.
        </Text>

        <TextInput
          style={styles.profileInput}
          placeholder="الاسم"
          placeholderTextColor="#94A3B8"
          value={profile.firstName}
          onChangeText={(v) => setProfile((p) => ({ ...p, firstName: v }))}
          textAlign="right"
        />

        <TextInput
          style={styles.profileInput}
          placeholder="اللقب"
          placeholderTextColor="#94A3B8"
          value={profile.lastName}
          onChangeText={(v) => setProfile((p) => ({ ...p, lastName: v }))}
          textAlign="right"
        />

        <GenderPicker
          value={profile.gender}
          onChange={(v) => setProfile((p) => ({ ...p, gender: v }))}
        />

        <TextInput
          style={[styles.profileInput, { marginTop: 12 }]}
          placeholder="تاريخ الميلاد  DD/MM/AAAA"
          placeholderTextColor="#94A3B8"
          value={profile.dateOfBirth}
          onChangeText={(v) => {
            const nums = v.replace(/\D/g, '');
            let formatted = nums;
            if (nums.length > 2) formatted = nums.slice(0, 2) + '/' + nums.slice(2);
            if (nums.length > 4) formatted = nums.slice(0, 2) + '/' + nums.slice(2, 4) + '/' + nums.slice(4);
            setProfile((p) => ({ ...p, dateOfBirth: formatted.slice(0, 10) }));
          }}
          keyboardType="numeric"
          textAlign="right"
          maxLength={10}
        />

        <Button
          title={mode === 'driver' ? "إعداد مساحة السائق →" : "ابدأ الرحلة →"}
          onPress={handleCompleteProfile}
          loading={isLoading}
          style={styles.mainBtn}
        />
      </View>
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={colors.primaryGradient as [string, string]}
        style={styles.header}
      >
        <Text style={styles.brandName}>RohWinBghit</Text>

        <View style={styles.progressContainer}>
          {[1, 2, 3].map((s) => (
            <React.Fragment key={s}>
              <View
                style={[
                  styles.progressDot,
                  step >= s && styles.progressDotActive,
                ]}
              />
              {s < 3 && (
                <Animated.View
                  style={[
                    styles.progressLine,
                    s === 1 && step >= 2 && styles.progressLineActive,
                    s === 2 && step >= 3 && styles.progressLineActive,
                  ]}
                />
              )}
            </React.Fragment>
          ))}
        </View>

        <Text style={styles.stepLabel}>
          {step === 1 ? 'رقم الهاتف' : step === 2 ? 'التحقق' : 'المعلومات الشخصية'}
        </Text>
      </LinearGradient>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <View style={styles.card}>
          <Animated.View style={[{ flex: 1 }, { opacity: fadeAnim }]}>
            {step === 1 && renderStep1()}
            {step === 2 && renderStep2()}
            {step === 3 && renderStep3()}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },

  header: {
    paddingTop: 56,
    paddingBottom: 28,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  brandName: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: -0.5,
    marginBottom: 20,
  },

  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  progressDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  progressDotActive: {
    backgroundColor: '#FFF',
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  progressLine: {
    width: 60,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginHorizontal: 4,
  },
  progressLineActive: {
    backgroundColor: '#FFF',
  },
  stepLabel: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },

  card: {
    flex: 1,
    marginTop: -20,
    backgroundColor: '#FFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    ...shadows.lg,
  },
  stepContent: {
    padding: spacing.xl,
    paddingBottom: 40,
  },

  stepBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  stepBadgeText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800',
  },
  stepTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: 6,
  },
  stepSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 22,
  },

  phoneRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 28,
  },
  countryCode: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 58,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    gap: 6,
  },
  flag: { fontSize: 20 },
  countryCodeText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  phoneInput: {
    flex: 1,
    height: 58,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: 2,
  },

  otpPhone: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  otpInstructions: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 22,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 20,
  },
  otpBox: {
    width: 46,
    height: 58,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  otpBoxActive: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: '#FFF',
  },
  otpBoxFilled: {
    borderColor: colors.primary,
    backgroundColor: '#FFF',
  },
  otpDigit: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  otpCursor: {
    position: 'absolute',
    width: 2,
    height: 26,
    backgroundColor: colors.primary,
  },
  otpHiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  resendRow: {
    alignItems: 'center',
    marginTop: 12,
  },
  resendLink: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '600',
  },
  countdownText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  backLink: {
    alignItems: 'center',
    marginTop: 16,
  },
  backLinkText: {
    fontSize: 14,
    color: colors.textMuted,
  },

  profileInput: {
    height: 58,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 16,
    color: colors.textPrimary,
    backgroundColor: '#F8FAFC',
    marginBottom: 12,
  },

  genderRow: {
    flexDirection: 'row',
    gap: 12,
  },
  genderBtn: {
    flex: 1,
    height: 58,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  genderBtnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  genderAr: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  genderFr: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  genderTextActive: { color: '#FFF' },

  mainBtn: {
    marginTop: 24,
  },
});

export default RegisterScreen;
