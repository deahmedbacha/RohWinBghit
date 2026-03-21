import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { colors, radius, typography, fontFamilies, fontWeights } from '../../constants/theme';
import { Typography } from '../common/Typography';

export interface AvatarProps {
  uri?: string | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  style?: StyleProp<ViewStyle>;
  showRing?: boolean;
}

const SIZE_MAP = {
  sm: 32,
  md: 44,
  lg: 56,
  xl: 80,
};

export const Avatar = ({ uri, name, size = 'md', style, showRing = false }: AvatarProps) => {
  const dim = SIZE_MAP[size];
  const borderRadius = radius.avatar;

  // Generate fallback URI if no image is provided
  const fallbackUri = name 
    ? `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${colors.primary.replace('#', '')}&color=fff`
    : null;

  const imageSource = uri ? { uri } : (fallbackUri ? { uri: fallbackUri } : null);

  return (
    <View style={[
      styles.container,
      showRing && styles.ring,
      { width: dim + (showRing ? 4 : 0), height: dim + (showRing ? 4 : 0), borderRadius: showRing ? dim : borderRadius },
      style
    ]}>
      {imageSource ? (
        <Image 
          source={imageSource} 
          style={{ width: dim, height: dim, borderRadius }} 
          contentFit="cover" 
        />
      ) : (
        <View style={[{ width: dim, height: dim, borderRadius }, styles.fallback]}>
          <Typography variant="bodyBold" style={{ color: colors.white }}>
            {name ? name.charAt(0).toUpperCase() : '?'}
          </Typography>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  ring: {
    borderWidth: 2,
    borderColor: colors.primaryLight,
  },
  fallback: {
    backgroundColor: colors.slateLight,
    justifyContent: 'center',
    alignItems: 'center',
  }
});

export default Avatar;
