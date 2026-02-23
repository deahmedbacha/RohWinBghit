import React, { useState, useEffect, useRef } from 'react';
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
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react-native';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import * as Haptics from 'expo-haptics';
import { authApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const { height } = Dimensions.get('window');

const LoginScreen = () => {
  const navigation = useNavigation<any>();
  const login = useAuthStore((state) => state.login);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [focusedInput, setFocusedInput] = useState<string | null>(null);

  const slideAnim = useRef(new Animated.Value(50)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, []);

  const handleLogin = async () => {
    if (!email || !password) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Erreur', 'Veuillez remplir tous les champs');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    setIsLoading(true);
    try {
      const response = await authApi.login(email, password);
      const { user, accessToken, refreshToken } = response.data.data;
      login(user, accessToken, refreshToken);
    } catch (error: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      console.error(error);
      const message = error.response?.data?.message || 'Identifiants incorrects';
      Alert.alert('Erreur', message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Hero Section (35%) */}
      <LinearGradient
        colors={colors.primaryGradient as [string, string]}
        style={styles.hero}
      >
        <View style={styles.heroContent}>
          <Typography variant="hero" color={colors.textWhite} align="center">
            RohWinBghit
          </Typography>
          <Typography variant="body" color={colors.textWhite} align="center" style={styles.tagline}>
            Voyagez ensemble, vivez mieux 🇩🇿
          </Typography>
        </View>
      </LinearGradient>

      {/* Login Card Section (65%) */}
      <Animated.View
        style={[
          styles.card,
          {
            opacity: opacityAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.formContainer}
        >
          <Typography variant="sectionTitle" style={styles.welcomeText}>
            Bon retour !
          </Typography>
          <Typography variant="body" color={colors.textSecondary} style={styles.subtitle}>
            Connectez-vous à votre compte
          </Typography>

          {/* Email Input */}
          <View style={styles.inputGroup}>
            <Typography variant="captionBold" color={colors.textSecondary} style={styles.label}>
              Email
            </Typography>
            <View
              style={[
                styles.inputContainer,
                focusedInput === 'email' && styles.inputContainerFocused,
              ]}
            >
              <Mail size={20} color={focusedInput === 'email' ? colors.primary : colors.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="votre@email.com"
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedInput('email')}
                onBlur={() => setFocusedInput(null)}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Typography variant="captionBold" color={colors.textSecondary} style={styles.label}>
                Mot de passe
              </Typography>
              <TouchableOpacity onPress={() => {/* Handle forgot password */ }}>
                <Typography variant="captionBold" color={colors.primary}>
                  Oublié ?
                </Typography>
              </TouchableOpacity>
            </View>
            <View
              style={[
                styles.inputContainer,
                focusedInput === 'password' && styles.inputContainerFocused,
              ]}
            >
              <Lock size={20} color={focusedInput === 'password' ? colors.primary : colors.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedInput('password')}
                onBlur={() => setFocusedInput(null)}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                {showPassword ? (
                  <EyeOff size={20} color={colors.textMuted} />
                ) : (
                  <Eye size={20} color={colors.textMuted} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <Button
            title="Se connecter"
            onPress={handleLogin}
            loading={isLoading}
            style={styles.loginButton}
          />

          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <Typography variant="caption" color={colors.textMuted} style={styles.dividerText}>
              ou
            </Typography>
            <View style={styles.dividerLine} />
          </View>

          <Button
            title="Créer un compte"
            onPress={() => navigation.navigate('Register')}
            variant="ghost"
          />
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundLight,
  },
  hero: {
    height: height * 0.4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 40,
  },
  tagline: {
    marginTop: spacing.sm,
    opacity: 0.9,
  },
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
  formContainer: {
    flex: 1,
  },
  welcomeText: {
    marginBottom: spacing.xs,
  },
  subtitle: {
    marginBottom: spacing.xxl,
  },
  inputGroup: {
    marginBottom: spacing.lg,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  label: {
    marginBottom: spacing.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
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
  loginButton: {
    marginTop: spacing.sm,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.xl,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    marginHorizontal: spacing.md,
  },
});

export default LoginScreen;
