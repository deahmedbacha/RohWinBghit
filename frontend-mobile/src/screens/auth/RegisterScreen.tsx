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
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { User, Mail, Phone, Lock, Eye, EyeOff, Car, Users, ArrowRight, ArrowLeft } from 'lucide-react-native';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { authApi } from '../../services/api';

const { width, height } = Dimensions.get('window');

const RegisterScreen = () => {
  const navigation = useNavigation<any>();
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [focusedInput, setFocusedInput] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: 'passenger' as 'passenger' | 'driver',
  });

  const [showPassword, setShowPassword] = useState(false);

  // Animations
  const slideAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0.33)).current;

  useEffect(() => {
    Animated.spring(progressAnim, {
      toValue: step / 3,
      useNativeDriver: false,
    }).start();

    Animated.spring(slideAnim, {
      toValue: -(step - 1) * width,
      useNativeDriver: Platform.OS !== 'web',
      tension: 50,
      friction: 10,
    }).start();
  }, [step]);

  const updateFormData = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const nextStep = () => {
    if (step === 1) {
      if (!formData.firstName || !formData.lastName || !formData.email) {
        Alert.alert('Champs requis', 'Veuillez remplir les informations personnelles.');
        return;
      }
    } else if (step === 2) {
      if (!formData.phone || !formData.password || !formData.confirmPassword) {
        Alert.alert('Champs requis', 'Veuillez remplir les informations de sécurité.');
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        Alert.alert('Erreur', 'Les mots de passe ne correspondent pas.');
        return;
      }
    }
    setStep((prev) => prev + 1);
  };

  const prevStep = () => setStep((prev) => prev - 1);

  const handleRegister = async () => {
    setIsLoading(true);
    try {
      await authApi.register({
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        role: formData.role,
      });

      Alert.alert(
        'Succès',
        'Votre compte a été créé ! Connectez-vous pour commencer.',
        [{ text: 'Se connecter', onPress: () => navigation.navigate('Login') }]
      );
    } catch (error: any) {
      console.error(error);
      const message = error.response?.data?.message || "Erreur lors de l'inscription";
      Alert.alert('Erreur', message);
    } finally {
      setIsLoading(false);
    }
  };

  const renderProgress = () => (
    <View style={styles.progressWrapper}>
      <View style={styles.progressBarBg}>
        <Animated.View
          style={[
            styles.progressBarFill,
            {
              width: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
      <Typography variant="micro" color={colors.textSecondary} style={styles.stepIndicator}>
        Étape {step} sur 3
      </Typography>
    </View>
  );

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={colors.primaryGradient as [string, string]}
        style={styles.hero}
      >
        <Typography variant="hero" color={colors.textWhite}>RohWinBghit</Typography>
        <Typography variant="body" color={colors.textWhite} style={styles.tagline}>
          Créez votre compte en 3 étapes
        </Typography>
      </LinearGradient>

      <View style={styles.card}>
        {renderProgress()}

        <Animated.View
          style={[
            styles.stepsContainer,
            { transform: [{ translateX: slideAnim }] },
          ]}
        >
          {/* Step 1: Personal Info */}
          <View style={styles.stepPage}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Typography variant="cardTitle" style={styles.stepTitle}>Infos personnelles</Typography>

              <View style={styles.inputGroup}>
                <Typography variant="captionBold" color={colors.textSecondary} style={styles.label}>Prénom</Typography>
                <View style={[styles.inputContainer, focusedInput === 'firstName' && styles.inputContainerFocused]}>
                  <User size={20} color={focusedInput === 'firstName' ? colors.primary : colors.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="Abdelkader"
                    value={formData.firstName}
                    onChangeText={(val) => updateFormData('firstName', val)}
                    onFocus={() => setFocusedInput('firstName')}
                    onBlur={() => setFocusedInput(null)}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Typography variant="captionBold" color={colors.textSecondary} style={styles.label}>Nom de famille</Typography>
                <View style={[styles.inputContainer, focusedInput === 'lastName' && styles.inputContainerFocused]}>
                  <User size={20} color={focusedInput === 'lastName' ? colors.primary : colors.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="Benali"
                    value={formData.lastName}
                    onChangeText={(val) => updateFormData('lastName', val)}
                    onFocus={() => setFocusedInput('lastName')}
                    onBlur={() => setFocusedInput(null)}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Typography variant="captionBold" color={colors.textSecondary} style={styles.label}>Email</Typography>
                <View style={[styles.inputContainer, focusedInput === 'email' && styles.inputContainerFocused]}>
                  <Mail size={20} color={focusedInput === 'email' ? colors.primary : colors.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="benali@email.com"
                    value={formData.email}
                    onChangeText={(val) => updateFormData('email', val)}
                    onFocus={() => setFocusedInput('email')}
                    onBlur={() => setFocusedInput(null)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              <Button title="Continuer" onPress={nextStep} style={styles.nextButton} rightIcon={<ArrowRight size={20} color={colors.textWhite} />} />
            </ScrollView>
          </View>

          {/* Step 2: Security & Phone */}
          <View style={styles.stepPage}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Typography variant="cardTitle" style={styles.stepTitle}>Sécurité</Typography>

              <View style={styles.inputGroup}>
                <Typography variant="captionBold" color={colors.textSecondary} style={styles.label}>Téléphone</Typography>
                <View style={[styles.inputContainer, focusedInput === 'phone' && styles.inputContainerFocused]}>
                  <Phone size={20} color={focusedInput === 'phone' ? colors.primary : colors.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="05 50 00 00 00"
                    value={formData.phone}
                    onChangeText={(val) => updateFormData('phone', val)}
                    onFocus={() => setFocusedInput('phone')}
                    onBlur={() => setFocusedInput(null)}
                    keyboardType="phone-pad"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Typography variant="captionBold" color={colors.textSecondary} style={styles.label}>Mot de passe</Typography>
                <View style={[styles.inputContainer, focusedInput === 'password' && styles.inputContainerFocused]}>
                  <Lock size={20} color={focusedInput === 'password' ? colors.primary : colors.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="••••••••"
                    value={formData.password}
                    onChangeText={(val) => updateFormData('password', val)}
                    onFocus={() => setFocusedInput('password')}
                    onBlur={() => setFocusedInput(null)}
                    secureTextEntry={!showPassword}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                    {showPassword ? <EyeOff size={20} color={colors.textMuted} /> : <Eye size={20} color={colors.textMuted} />}
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Typography variant="captionBold" color={colors.textSecondary} style={styles.label}>Confirmer</Typography>
                <View style={[styles.inputContainer, focusedInput === 'confirm' && styles.inputContainerFocused]}>
                  <Lock size={20} color={focusedInput === 'confirm' ? colors.primary : colors.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="••••••••"
                    value={formData.confirmPassword}
                    onChangeText={(val) => updateFormData('confirmPassword', val)}
                    onFocus={() => setFocusedInput('confirm')}
                    onBlur={() => setFocusedInput(null)}
                    secureTextEntry={!showPassword}
                  />
                </View>
              </View>

              <View style={styles.buttonRow}>
                <Button title="Retour" onPress={prevStep} variant="outline" style={styles.flex1} leftIcon={<ArrowLeft size={20} color={colors.primary} />} />
                <View style={spacing.sm as any} />
                <Button title="Continuer" onPress={nextStep} style={styles.flex2} rightIcon={<ArrowRight size={20} color={colors.textWhite} />} />
              </View>
            </ScrollView>
          </View>

          {/* Step 3: Role Selection */}
          <View style={styles.stepPage}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Typography variant="cardTitle" style={styles.stepTitle}>Choisissez votre rôle</Typography>
              <Typography variant="body" color={colors.textSecondary} style={styles.stepSubtitle}>
                Vous pourrez toujours changer plus tard
              </Typography>

              <TouchableOpacity
                style={[styles.roleCard, formData.role === 'passenger' && styles.roleCardActive]}
                onPress={() => updateFormData('role', 'passenger')}
              >
                <View style={[styles.roleIcon, formData.role === 'passenger' && styles.roleIconActive]}>
                  <Users size={32} color={formData.role === 'passenger' ? colors.primary : colors.textMuted} />
                </View>
                <View style={styles.roleContent}>
                  <Typography variant="cardTitle">Passager</Typography>
                  <Typography variant="caption" color={colors.textSecondary}>Je cherche des trajets abordables</Typography>
                </View>
                {formData.role === 'passenger' && <View style={styles.selectedDot} />}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.roleCard, formData.role === 'driver' && styles.roleCardActive]}
                onPress={() => updateFormData('role', 'driver')}
              >
                <View style={[styles.roleIcon, formData.role === 'driver' && styles.roleIconActive]}>
                  <Car size={32} color={formData.role === 'driver' ? colors.primary : colors.textMuted} />
                </View>
                <View style={styles.roleContent}>
                  <Typography variant="cardTitle">Conducteur</Typography>
                  <Typography variant="caption" color={colors.textSecondary}>Je propose mes places libres</Typography>
                </View>
                {formData.role === 'driver' && <View style={styles.selectedDot} />}
              </TouchableOpacity>

              <View style={styles.buttonRow}>
                <Button title="Retour" onPress={prevStep} variant="outline" style={styles.flex1} />
                <View style={{ width: 12 }} />
                <Button title="S'inscrire" onPress={handleRegister} loading={isLoading} style={styles.flex2} />
              </View>
            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundLight,
  },
  hero: {
    height: height * 0.25,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  tagline: {
    marginTop: spacing.xs,
    opacity: 0.9,
  },
  card: {
    flex: 1,
    marginTop: -30,
    backgroundColor: colors.backgroundCard,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingTop: spacing.xl,
    ...shadows.lg,
  },
  progressWrapper: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
  },
  stepIndicator: {
    marginTop: 8,
    textAlign: 'right',
  },
  stepsContainer: {
    flexDirection: 'row',
    width: width * 3,
  },
  stepPage: {
    width: width,
    paddingHorizontal: spacing.xl,
  },
  stepTitle: {
    marginBottom: spacing.xs,
  },
  stepSubtitle: {
    marginBottom: spacing.xl,
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  label: {
    marginBottom: spacing.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    backgroundColor: '#F8FAFC',
  },
  inputContainerFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.backgroundCard,
  },
  input: {
    flex: 1,
    marginLeft: spacing.md,
    fontSize: 16,
    color: colors.textPrimary,
  },
  nextButton: {
    marginTop: spacing.xl,
  },
  buttonRow: {
    flexDirection: 'row',
    marginTop: spacing.xl,
    marginBottom: spacing.xxxl,
  },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: colors.border,
    marginBottom: spacing.md,
    backgroundColor: '#F8FAFC',
  },
  roleCardActive: {
    borderColor: colors.primary,
    backgroundColor: '#F0FDF4',
  },
  roleIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    backgroundColor: colors.backgroundCard,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  roleIconActive: {
    backgroundColor: colors.backgroundCard,
  },
  roleContent: {
    flex: 1,
    marginLeft: spacing.lg,
  },
  selectedDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: colors.textWhite,
  },
});

export default RegisterScreen;
