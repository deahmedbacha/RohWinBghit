import React from 'react';
import { StyleSheet, View, TouchableOpacity, Dimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { User, Car } from 'lucide-react-native';
import { colors, spacing, radius, typography, shadows } from '../constants/theme';
import { Typography } from '../components/common/Typography';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const OnboardingScreen = () => {
  const navigation = useNavigation<any>();

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={colors.primaryGradient as [string, string]}
        style={styles.hero}
      >
        <Typography variant="hero" color={colors.textWhite} align="center">
          RohWinBghit
        </Typography>
        <Typography variant="body" color={colors.textWhite} align="center" style={styles.tagline}>
          Voyagez ensemble, vivez mieux 🇩🇿
        </Typography>
      </LinearGradient>

      <View style={styles.card}>
        <Typography variant="h2" style={styles.welcomeText} align="center">
          Choisissez votre espace
        </Typography>
        <View style={styles.choiceContainer}>
          {/* Espace Passager */}
          <TouchableOpacity
            style={styles.choiceBtn}
            onPress={() => navigation.navigate('Login', { mode: 'passenger' })}
          >
            <View style={styles.roleIcon}>
              <User size={32} color={colors.primary} />
            </View>
            <View style={styles.roleContent}>
              <Typography variant="h3">Je voyage</Typography>
              <Typography variant="caption" color={colors.textSecondary}>
                Trouvez un trajet
              </Typography>
            </View>
          </TouchableOpacity>

          {/* Espace Chauffeur */}
          <TouchableOpacity
            style={styles.choiceBtn}
            onPress={() => navigation.navigate('Login', { mode: 'driver' })}
          >
            <View style={styles.roleIcon}>
              <Car size={32} color={colors.primary} />
            </View>
            <View style={styles.roleContent}>
              <Typography variant="h3">Je conduis</Typography>
              <Typography variant="caption" color={colors.textSecondary}>
                Proposez un trajet
              </Typography>
            </View>
          </TouchableOpacity>
        </View>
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
    flex: 0.4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagline: {
    marginTop: spacing.sm,
    opacity: 0.9,
  },
  card: {
    flex: 0.6,
    marginTop: -30,
    backgroundColor: colors.backgroundCard,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    ...shadows.lg,
  },
  welcomeText: {
    marginBottom: spacing.xxl,
  },
  choiceContainer: {
    gap: spacing.lg,
  },
  choiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: '#F8FAFC',
  },
  roleIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    backgroundColor: colors.backgroundCard,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.sm,
  },
  roleContent: {
    flex: 1,
    marginLeft: spacing.lg,
  },
});

export default OnboardingScreen;

