import React, { useState, useCallback } from 'react';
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

const FONT_SIZE_MAP = {
  sm: 13,
  md: 17,
  lg: 22,
  xl: 30,
};

export const Avatar = ({ uri, name, size = 'md', style, showRing = false }: AvatarProps) => {
  const dim = SIZE_MAP[size];
  const borderRadius = radius.avatar;
  const [imageError, setImageError] = useState(false);

  const handleError = useCallback(() => setImageError(true), []);

  // Derive initials from uri query param or name prop
  const initials = (() => {
    if (name) return name.charAt(0).toUpperCase();
    if (uri) {
      try {
        const url = new URL(uri);
        const nameParam = url.searchParams.get('name');
        if (nameParam) return nameParam.charAt(0).toUpperCase();
      } catch {}
    }
    return '?';
  })();

  const showImage = (uri || name) && !imageError;

  // Generate fallback URI if no direct image is provided
  const fallbackUri = name
    ? `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${colors.primary.replace('#', '')}&color=fff`
    : null;

  const resolveUri = (u: string) => {
    if (u.startsWith('http') || u.startsWith('data:') || u.startsWith('file:')) return u;
    const baseUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/api$/, '') || '';
    return `${baseUrl}${u.startsWith('/') ? '' : '/'}${u}`;
  };

  const imageSource = uri ? { uri: resolveUri(uri) } : (fallbackUri ? { uri: fallbackUri } : null);

  return (
    <View style={[
      styles.container,
      showRing && styles.ring,
      { width: dim + (showRing ? 4 : 0), height: dim + (showRing ? 4 : 0), borderRadius: showRing ? dim : borderRadius },
      style
    ]}>
      {showImage && imageSource ? (
        <Image
          source={imageSource}
          style={{ width: dim, height: dim, borderRadius }}
          contentFit="cover"
          onError={handleError}
        />
      ) : (
        <View style={[{ width: dim, height: dim, borderRadius }, styles.fallback]}>
          <Typography variant="bodyBold" style={{ color: colors.white, fontSize: FONT_SIZE_MAP[size] }}>
            {initials}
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
