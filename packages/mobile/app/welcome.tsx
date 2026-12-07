import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import { spacing, fontSize, fontWeight, borderRadius } from '../src/theme/spacing';

export default function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoRow}>
            <View style={styles.logoBadge}>
              <Ionicons name="sparkles" size={20} color={colors.white} />
            </View>
            <Text style={styles.logoText}>MistriPe</Text>
          </View>
          <Pressable style={styles.languageButton} onPress={() => {}}>
            <Ionicons name="globe-outline" size={18} color={colors.text.primary} />
            <Text style={styles.languageText}>English</Text>
          </Pressable>
        </View>

        {/* Hero Placeholder */}
        <View style={styles.heroPlaceholder}>
          <Ionicons name="home-outline" size={48} color={colors.text.tertiary} />
        </View>

        <View style={styles.content}>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={16} color={colors.primary[600]} />
            <Text style={styles.locationText}>
              INDIRANAGAR &bull; BENGALURU
            </Text>
          </View>

          <Text style={styles.headline}>Trusted help, right at home.</Text>
          <Text style={styles.subhead}>
            Book verified local professionals, message or call directly, and
            know what to expect.
          </Text>

          <View style={styles.ctaGroup}>
            <Button
              title="Find a professional"
              variant="primary"
              size="lg"
              onPress={() => router.push('/(tabs)')}
              fullWidth
            />
            <Button
              title="Create an account"
              variant="outline"
              size="lg"
              onPress={() => router.push('/auth/signup')}
              fullWidth
            />
            <Pressable style={styles.loginLink} onPress={() => router.push('/auth/login')}>
              <Text style={styles.loginLinkText}>Already have an account? Sign in</Text>
            </Pressable>
          </View>

          <View style={styles.quickActions}>
            <Pressable style={styles.quickAction} onPress={() => router.push('/how-it-works')}>
              <View style={styles.quickActionIcon}>
                <Ionicons name="checkmark-done-outline" size={20} color={colors.primary[600]} />
              </View>
              <View>
                <Text style={styles.quickActionTitle}>How it works</Text>
                <Text style={styles.quickActionSubtitle}>A simple 3-step guide</Text>
              </View>
            </Pressable>
            <Pressable style={styles.quickAction} onPress={() => router.push('/become-a-pro')}>
              <View style={styles.quickActionIcon}>
                <Ionicons name="briefcase-outline" size={20} color={colors.primary[600]} />
              </View>
              <View>
                <Text style={styles.quickActionTitle}>Become a pro</Text>
                <Text style={styles.quickActionSubtitle}>Grow your local business</Text>
              </View>
            </Pressable>
            <Pressable style={styles.quickAction} onPress={() => router.push('/support')}>
              <View style={styles.quickActionIcon}>
                <Ionicons name="headset-outline" size={20} color={colors.primary[600]} />
              </View>
              <View>
                <Text style={styles.quickActionTitle}>Support</Text>
                <Text style={styles.quickActionSubtitle}>We&rsquo;re here to help</Text>
              </View>
            </Pressable>
          </View>

          <Text style={styles.tagline}>Safe, clear, local.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background.primary,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[600],
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -1,
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
  },
  languageText: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
  },
  heroPlaceholder: {
    width: '100%',
    height: 160,
    borderRadius: borderRadius.xl,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    backgroundColor: colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  locationText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headline: {
    fontSize: fontSize['3xl'],
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    lineHeight: fontSize['3xl'] * 1.2,
    marginBottom: spacing.sm,
  },
  subhead: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    lineHeight: fontSize.base * 1.6,
    marginBottom: spacing.xl,
  },
  ctaGroup: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  loginLink: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  loginLinkText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    fontWeight: fontWeight.normal,
  },
  quickActions: {
    gap: spacing.md,
  },
  quickAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  quickActionIcon: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  quickActionSubtitle: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  tagline: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
