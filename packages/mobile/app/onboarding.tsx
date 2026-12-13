import React, { useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BrandMark } from '../src/components/layout/BrandMark';
import { Button } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../src/theme/spacing';

const ONBOARDING_KEY = 'hasSeenOnboarding';

const SLIDES = [
  {
    id: 'discover',
    icon: 'people-outline' as const,
    accent: colors.primary[600],
    eyebrow: 'LOCAL HELP, MADE SIMPLE',
    title: 'Find the right pro nearby',
    description:
      'Browse local professionals, compare their experience and reviews, and choose someone who feels right.',
    feature: 'Trusted professionals near you',
    featureIcon: 'location-outline' as const,
  },
  {
    id: 'book',
    icon: 'calendar-clear-outline' as const,
    accent: colors.success[600],
    eyebrow: 'BOOK ON YOUR SCHEDULE',
    title: 'A smoother way to get it done',
    description:
      'Share what you need, agree on the details, and keep your booking information together in one place.',
    feature: 'Clear booking updates',
    featureIcon: 'checkmark-circle-outline' as const,
  },
  {
    id: 'trust',
    icon: 'shield-checkmark-outline' as const,
    accent: colors.warning[600],
    eyebrow: 'CONFIDENCE AT EVERY STEP',
    title: 'Choose with confidence',
    description:
      'See verification and customer feedback before you connect with a professional.',
    feature: 'Profiles with ratings and reviews',
    featureIcon: 'star-outline' as const,
  },
];

function OnboardingSlide({
  item,
  width,
}: {
  item: (typeof SLIDES)[number];
  width: number;
}) {
  return (
    <View style={[styles.slide, { width }]}>
      <View style={styles.visual}>
        <View
          style={[
            styles.visualGlow,
            { backgroundColor: `${item.accent}12` },
          ]}
        />
        <View style={styles.visualTopLine}>
          <View style={styles.visualBrandDot}>
            <BrandMark />
          </View>
          <Text style={styles.visualBrand}>MistriPe</Text>
          <View style={styles.visualStatus}>
            <View style={[styles.statusDot, { backgroundColor: item.accent }]} />
            <Text style={styles.visualStatusText}>Made for your home</Text>
          </View>
        </View>

        <View style={styles.visualCenter}>
          <View style={[styles.iconHalo, { backgroundColor: `${item.accent}12` }]}>
            <View style={[styles.iconCircle, { backgroundColor: item.accent }]}>
              <Ionicons name={item.icon} size={48} color={colors.white} />
            </View>
          </View>
          <View style={styles.featureCard}>
            <View
              style={[
                styles.featureIcon,
                { backgroundColor: `${item.accent}14` },
              ]}
            >
              <Ionicons
                name={item.featureIcon}
                size={18}
                color={item.accent}
              />
            </View>
            <Text style={styles.featureText}>{item.feature}</Text>
            <Ionicons
              name="checkmark-circle"
              size={18}
              color={colors.success[600]}
            />
          </View>
        </View>

        <View style={styles.visualBottomLine}>
          <Ionicons name="shield-checkmark" size={15} color={colors.primary[600]} />
          <Text style={styles.visualBottomText}>
            Local services you can feel good about
          </Text>
        </View>
      </View>

      <View style={styles.copy}>
        <Text style={styles.eyebrow}>{item.eyebrow}</Text>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.description}>{item.description}</Text>
      </View>
    </View>
  );
}

export default function OnboardingScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const width =
    Platform.OS === 'web' ? Math.min(windowWidth, 480) : windowWidth;
  const listRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const isLastSlide = currentIndex === SLIDES.length - 1;

  const finishOnboarding = async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
    } catch {
      // Continue even if local storage is unavailable.
    }
    router.replace('/auth/signup');
  };

  const goNext = () => {
    if (isLastSlide) {
      void finishOnboarding();
      return;
    }
    listRef.current?.scrollToIndex({
      index: currentIndex + 1,
      animated: true,
    });
  };

  const handleScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    setCurrentIndex(
      Math.round(event.nativeEvent.contentOffset.x / Math.max(1, width)),
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={[styles.screen, { width }]}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <BrandMark />
            <Text style={styles.brandName}>MistriPe</Text>
          </View>
          {!isLastSlide && (
            <Pressable
              accessibilityRole="button"
              onPress={() => void finishOnboarding()}
              hitSlop={10}
              style={styles.skipButton}
            >
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
          )}
        </View>

        <Animated.FlatList
          ref={listRef}
          data={SLIDES}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScrollEnd}
          getItemLayout={(_, index) => ({
            length: width,
            offset: width * index,
            index,
          })}
          renderItem={({ item }) => (
            <OnboardingSlide item={item} width={width} />
          )}
        />

        <View style={styles.footer}>
          <View style={styles.progress}>
            <Text style={styles.progressCount}>
              {String(currentIndex + 1).padStart(2, '0')}
            </Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${((currentIndex + 1) / SLIDES.length) * 100}%` },
                ]}
              />
            </View>
            <Text style={styles.progressTotal}>
              {String(SLIDES.length).padStart(2, '0')}
            </Text>
          </View>

          <Button
            title={isLastSlide ? 'Get started' : 'Continue'}
            onPress={goNext}
            size="lg"
            fullWidth
            rightIcon={
              <Ionicons
                name="arrow-forward"
                size={18}
                color={colors.white}
              />
            }
            style={styles.continueButton}
          />

          <View style={styles.loginPrompt}>
            <Text style={styles.loginText}>Already have an account?</Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push('/auth/login')}
              hitSlop={8}
            >
              <Text style={styles.loginLink}>Log in</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  screen: {
    flex: 1,
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: colors.background.primary,
    ...Platform.select({
      web: {
        minHeight: '100vh',
      },
    }),
  },
  header: {
    height: 56,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  brandName: {
    color: colors.text.primary,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.4,
  },
  skipButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  skipText: {
    color: colors.text.tertiary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  slide: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  visual: {
    flex: 1,
    minHeight: 270,
    maxHeight: 390,
    borderRadius: borderRadius['2xl'],
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  visualGlow: {
    position: 'absolute',
    width: 230,
    height: 230,
    borderRadius: 115,
    top: 46,
    alignSelf: 'center',
  },
  visualTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  visualBrandDot: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  visualBrand: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  visualStatus: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.secondary,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  visualStatusText: {
    color: colors.text.secondary,
    fontSize: 10,
    fontWeight: fontWeight.medium,
  },
  visualCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  iconHalo: {
    width: 150,
    height: 150,
    borderRadius: 75,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 104,
    height: 104,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: colors.text.primary,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.14,
        shadowRadius: 16,
      },
      android: { elevation: 6 },
      web: { boxShadow: '0 12px 24px rgba(15, 23, 42, 0.14)' },
    }),
  },
  featureCard: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
  },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flexShrink: 1,
    color: colors.text.primary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  visualBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingTop: spacing.sm,
  },
  visualBottomText: {
    color: colors.text.tertiary,
    fontSize: 10,
  },
  copy: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  eyebrow: {
    color: colors.primary[600],
    fontSize: 10,
    fontWeight: fontWeight.bold,
    letterSpacing: 1.1,
  },
  title: {
    marginTop: spacing.sm,
    color: colors.text.primary,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.7,
  },
  description: {
    marginTop: spacing.sm,
    color: colors.text.secondary,
    fontSize: fontSize.base,
    lineHeight: 24,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  progressCount: {
    color: colors.text.primary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: colors.border.light,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: colors.primary[600],
  },
  progressTotal: {
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
  },
  continueButton: {
    borderRadius: borderRadius.xl,
  },
  loginPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  loginText: {
    color: colors.text.tertiary,
    fontSize: fontSize.sm,
  },
  loginLink: {
    color: colors.primary[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
});
