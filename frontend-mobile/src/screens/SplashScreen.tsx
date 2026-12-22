import React, { useEffect } from 'react';
import { StyleSheet, View, Dimensions, Image } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { typography, spacing } from '../constants/theme';
import { PremiumBackground } from '../components/effects/PremiumBackground';
import { Fonts } from '../constants/fonts';

const { width } = Dimensions.get('window');

const SplashScreen = ({ onFinish }: { onFinish?: () => void }) => {
  const { colors, isDark } = useTheme();
  
  const logoOpacity = useSharedValue(0);
  const logoTranslateY = useSharedValue(20);
  const textOpacity = useSharedValue(0);

  useEffect(() => {
    // Elegant entry animation sequence
    logoOpacity.value = withTiming(1, { duration: 1000, easing: Easing.out(Easing.cubic) });
    logoTranslateY.value = withSpring(0, { 
      damping: 20,
      stiffness: 90,
    });

    textOpacity.value = withDelay(600, 
      withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) })
    );

    // Optional: Auto transition after delay if onFinish is provided
    if (onFinish) {
      setTimeout(() => {
        runOnJS(onFinish)();
      }, 3000);
    }
  }, []);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ translateY: logoTranslateY.value }]
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  // Using a darker, more premium background if in dark mode
  const backgroundColor = isDark ? '#111111' : colors.primaryDarker;

  return (
    <View style={[styles.container, { backgroundColor }]}>
      <PremiumBackground />
      
      <Animated.View style={[styles.content, logoStyle]}>
        <Image 
          source={require('../../assets/brand/RohWinBghit_logo_white_text.png')} 
          style={styles.logoImage}
          resizeMode="contain"
        />
      </Animated.View>

      <Animated.View style={[styles.textContainer, textStyle]}>
        <Animated.Text style={[styles.subtitle, { color: 'rgba(255,255,255,0.7)' }]}>
          Votre trajet, notre priorité
        </Animated.Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    zIndex: 10,
    width: width * 0.8,
  },
  logoImage: {
    width: '100%',
    height: 120, // Adjust height to keep the wide logo proportion
  },
  textContainer: {
    position: 'absolute',
    bottom: 80,
    alignItems: 'center',
    width: '100%',
    zIndex: 10,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: Fonts.regular,
    letterSpacing: 0.5,
  },
});

export default SplashScreen;
