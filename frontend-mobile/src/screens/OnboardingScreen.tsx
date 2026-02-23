import React, { useState, useRef } from 'react';
import {
  StyleSheet,
  View,
  FlatList,
  Dimensions,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import { colors, spacing, radius } from '../constants/theme';
import { Typography } from '../components/common/Typography';
import { Button } from '../components/common/Button';

const { width } = Dimensions.get('window');

const slides = [
  {
    id: '1',
    title: 'Voyagez malin',
    description: 'Économisez sur vos trajets quotidiens en partageant vos frais de route.',
    icon: 'car-sport' as const,
    color: colors.primary,
  },
  {
    id: '2',
    title: 'Sécurité garantie',
    description: 'Conducteurs vérifiés et communauté de confiance pour des trajets sereins.',
    icon: 'shield-checkmark' as const,
    color: '#6366f1',
  },
  {
    id: '3',
    title: "C'est parti !",
    description: "Rejoignez des milliers d'utilisateurs et trouvez votre prochain trajet en Algérie.",
    icon: 'rocket' as const,
    color: '#f59e0b',
  },
];

const OnboardingScreen = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const slidesRef = useRef<FlatList>(null);
  const setHasSeenOnboarding = useAuthStore((state) => state.setHasSeenOnboarding);

  const viewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems && viewableItems.length > 0) {
      setCurrentIndex(viewableItems[0].index);
    }
  }).current;

  const viewConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  const scrollTo = () => {
    if (currentIndex < slides.length - 1) {
      slidesRef.current?.scrollToIndex({ index: currentIndex + 1 });
    } else {
      setHasSeenOnboarding(true);
    }
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.slide}>
      <View style={[styles.iconContainer, { backgroundColor: item.color + '15' }]}>
        <Ionicons name={item.icon} size={100} color={item.color} />
      </View>
      <View style={styles.textContainer}>
        <Typography variant="hero" style={styles.title}>{item.title}</Typography>
        <Typography variant="body" color={colors.textSecondary} style={styles.description}>{item.description}</Typography>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={{ flex: 3 }}>
        <FlatList
          data={slides}
          renderItem={renderItem}
          horizontal
          showsHorizontalScrollIndicator={false}
          pagingEnabled
          bounces={false}
          keyExtractor={(item, index) => (item?.id || index).toString()}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
            useNativeDriver: false,
          })}
          onViewableItemsChanged={viewableItemsChanged}
          viewabilityConfig={viewConfig}
          ref={slidesRef}
        />
      </View>

      <View style={styles.footer}>
        <View style={styles.indicatorContainer}>
          {slides.map((_, i) => {
            const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
            const dotWidth = scrollX.interpolate({
              inputRange,
              outputRange: [10, 24, 10],
              extrapolate: 'clamp',
            });
            const opacity = scrollX.interpolate({
              inputRange,
              outputRange: [0.3, 1, 0.3],
              extrapolate: 'clamp',
            });
            return (
              <Animated.View
                key={i.toString()}
                style={[styles.dot, { width: dotWidth, opacity, backgroundColor: colors.primary }]}
              />
            );
          })}
        </View>

        <View style={styles.buttonContainer}>
          {currentIndex === slides.length - 1 ? (
            <Button
              title="Commencer"
              onPress={() => setHasSeenOnboarding(true)}
            />
          ) : (
            <View style={styles.row}>
              <TouchableOpacity onPress={() => setHasSeenOnboarding(true)}>
                <Typography variant="captionBold" style={styles.skip}>Passer</Typography>
              </TouchableOpacity>
              <TouchableOpacity style={styles.nextBtn} onPress={scrollTo}>
                <Ionicons name="arrow-forward" size={24} color={colors.textWhite} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundCard,
  },
  slide: {
    width,
    alignItems: 'center',
    padding: spacing.xl,
    justifyContent: 'center',
  },
  iconContainer: {
    width: 200,
    height: 200,
    borderRadius: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  textContainer: {
    alignItems: 'center',
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  description: {
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
  footer: {
    padding: spacing.xl,
    justifyContent: 'space-between',
  },
  indicatorContainer: {
    flexDirection: 'row',
    height: 10,
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  dot: {
    height: 10,
    borderRadius: 5,
    marginHorizontal: 4,
  },
  buttonContainer: {
    height: 60,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skip: {
    fontWeight: '700',
  },
  nextBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
});

export default OnboardingScreen;
