import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface OrbProps {
  size: number;
  startX: number;
  startY: number;
  color: string;
  duration: number;
  opacity?: number;
  movementX?: number;
  movementY?: number;
}

const AnimatedOrb: React.FC<OrbProps> = ({ 
  size, startX, startY, color, duration, 
  opacity = 0.4, movementX = 80, movementY = 60 
}) => {
  const translateX = useSharedValue(startX);
  const translateY = useSharedValue(startY);
  const scale = useSharedValue(1);

  useEffect(() => {
    translateX.value = withRepeat(
      withTiming(startX + movementX, { duration, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    translateY.value = withRepeat(
      withTiming(startY + movementY, { duration: duration * 1.2, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    scale.value = withRepeat(
      withTiming(1.15, { duration: duration * 0.8, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => {
      cancelAnimation(translateX);
      cancelAnimation(translateY);
      cancelAnimation(scale);
    };
  }, []);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value }, 
      { translateY: translateY.value }, 
      { scale: scale.value }
    ] as any,
  }));

  return (
    <Animated.View
      style={[
        styles.orb,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          opacity,
        },
        orbStyle,
      ]}
    />
  );
};

export const PremiumBackground: React.FC = () => {
  const { colors, isDark } = useTheme();
  
  // Clean, brand-aligned colors. No yellow/gold.
  const mainColor = colors.primary; 
  const secondaryColor = colors.primaryLight;
  const accentColor = isDark ? colors.primaryDark : colors.primaryLighter;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <AnimatedOrb 
        size={400} 
        startX={-150} 
        startY={-100} 
        color={mainColor} 
        duration={18000} 
        opacity={isDark ? 0.08 : 0.12}
      />
      <AnimatedOrb 
        size={300} 
        startX={SCREEN_WIDTH - 150} 
        startY={SCREEN_HEIGHT * 0.4} 
        color={accentColor} 
        duration={22000} 
        opacity={isDark ? 0.06 : 0.1}
        movementX={-60}
      />
      <AnimatedOrb 
        size={450} 
        startX={-100} 
        startY={SCREEN_HEIGHT * 0.7} 
        color={secondaryColor} 
        duration={25000} 
        opacity={isDark ? 0.04 : 0.08}
        movementY={-80}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  orb: { 
    position: 'absolute',
  },
});
