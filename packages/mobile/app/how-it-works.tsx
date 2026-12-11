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
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../src/theme/spacing';

const STEPS = [
  {
    number: '1',
    title: 'Find someone nearby',
    description:
      'Search verified pros in Indiranagar and compare ratings, availability and starting prices.',
  },
  {
    number: '2',
    title: 'Connect your way',
    description:
      'Send a message, call directly, or choose a convenient booking time.',
  },
  {
    number: '3',
    title: 'Agree before work starts',
    description:
      'Discuss the job and confirm the price directly with your professional.',
  },
];

export default function HowItWorksScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.headerBar}>
          <Pressable
            style={styles.backButton}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/')
            }
          >
            <Ionicons
              name="chevron-back-outline"
              size={20}
              color={colors.primary[600]}
            />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.headerTitle}>How it works</Text>
          <View style={styles.spacer} />
        </View>

        <View style={styles.hero}>
          <Text style={styles.headline}>Good help, made simple.</Text>
          <Text style={styles.subhead}>
            From finding a local expert to getting the work done.
          </Text>
        </View>

        <View style={styles.tabsContainer}>
          <View style={styles.tabRow}>
            <Pressable
              style={[styles.tab, styles.tabActive]}
              onPress={() => {}}
            >
              <Text style={styles.tabLabel}>Customer</Text>
            </Pressable>
            <Pressable style={styles.tab} onPress={() => {}}>
              <Text style={styles.tabLabel}>Professional</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.stepsContainer}>
          {STEPS.map((step, idx) => (
            <View key={step.number} style={styles.stepCard}>
              <Card variant="outlined" padding="none" style={styles.cardInner}>
                <View style={styles.cardContent}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{step.number}</Text>
                  </View>
                  <View style={styles.stepBody}>
                    <Text style={styles.stepTitle}>{step.title}</Text>
                    <Text style={styles.stepDescription}>
                      {step.description}
                    </Text>
                  </View>
                </View>
              </Card>
            </View>
          ))}
        </View>

        <View style={styles.infoBox}>
          <Ionicons
            name="information-circle-outline"
            size={16}
            color={colors.text.secondary}
          />
          <Text style={styles.infoText}>
            No booking payment required to make a direct call.
          </Text>
        </View>

        <Button
          title="Explore local pros"
          variant="primary"
          size="lg"
          onPress={() => router.push('/(tabs)')}
          fullWidth
          style={styles.exploreButton}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    flexGrow: 1,
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.background.primary,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  backText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.primary[600],
  },
  headerTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  spacer: {
    width: 32,
  },
  hero: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
  },
  headline: {
    fontSize: fontSize['3xl'],
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    lineHeight: fontSize['3xl'] * 1.2,
  },
  subhead: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    lineHeight: fontSize.base * 1.6,
    marginTop: spacing.sm,
  },
  tabsContainer: {
    marginBottom: spacing.md,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.lg,
    padding: 2,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.white,
  },
  tabLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.secondary,
  },
  stepsContainer: {
    gap: spacing.md,
  },
  stepCard: {
    marginBottom: spacing.md,
  },
  cardInner: {
    backgroundColor: colors.white,
  },
  cardContent: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  stepNumber: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary[100],
    flexShrink: 0,
  },
  stepNumberText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.primary[600],
  },
  stepBody: {
    flex: 1,
  },
  stepTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  stepDescription: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    lineHeight: fontSize.sm * 1.5,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginTop: spacing.lg,
  },
  infoText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    lineHeight: fontSize.sm * 1.5,
  },
  exploreButton: {
    marginTop: spacing.xl,
  },
});
