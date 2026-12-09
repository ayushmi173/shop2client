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
import { Button, Input, Card } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import { spacing, fontSize, fontWeight, borderRadius } from '../src/theme/spacing';

const FAQ_ITEMS = [
  {
    question: 'How are professionals verified?',
    answer:
      'Identity and skill documents are checked before a professional is activated.',
  },
  {
    question: 'When do I pay?',
    answer:
      'Estimates are shown before work begins. Direct calls do not require a booking payment.',
  },
  {
    question: 'Can I contact a professional directly?',
    answer:
      'Yes, you can message or call a professional directly through the app.',
  },
];

export default function SupportCenterScreen() {
  const [expanded, setExpanded] = React.useState<Set<number>>(new Set([0]));
  const [isLoading, setIsLoading] = React.useState(false);

  const toggleItem = (index: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headerBar}>
          <Pressable
            style={styles.backButton}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          >
            <Ionicons name="chevron-back-outline" size={20} color={colors.primary[600]} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Support</Text>
          <View style={styles.spacer} />
        </View>

        <View style={styles.heading}>
          <Text style={styles.headline}>How can we help?</Text>
          <Text style={styles.subhead}>
            Find clear answers or send our team a support request.
          </Text>
        </View>

        <Input
          placeholder="Search help topics"
          leftIcon="search-outline"
          containerStyle={styles.searchInput}
          variant="filled"
        />

        <View style={styles.accordion}>
          {FAQ_ITEMS.map((item, index) => (
            <View key={index} style={styles.accordionItem}>
              <Pressable
                style={styles.accordionTrigger}
                onPress={() => toggleItem(index)}
              >
                <Text style={styles.accordionQuestion}>
                  {item.question}
                </Text>
                <Ionicons
                  name={
                    expanded.has(index)
                      ? 'chevron-up-outline'
                      : 'chevron-down-outline'
                  }
                  size={18}
                  color={colors.primary[600]}
                />
              </Pressable>
              {expanded.has(index) && (
                <View style={styles.accordionContent}>
                  <Text style={styles.accordionAnswer}>{item.answer}</Text>
                </View>
              )}
            </View>
          ))}
        </View>

        <Card variant="outlined" style={styles.contactCard}>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Contact support</Text>
            <View style={styles.buttonRow}>
              <Button
                title="Message support"
                variant="primary"
                size="sm"
                fullWidth
                onPress={() => router.push('/message-aarav')}
              />
              <Button
                title="Call support"
                variant="outline"
                size="sm"
                fullWidth
                onPress={() => {}}
              />
            </View>
          </View>
        </Card>

        <Card variant="outlined" style={styles.requestCard}>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Send a support request</Text>
            <View style={styles.formRow}>
              <Input
                placeholder="Category"
                leftIcon="list-outline"
                containerStyle={styles.inputFlex1}
                variant="filled"
              />
              <Input
                placeholder="Tell us what happened"
                leftIcon="chatbubble-outline"
                containerStyle={styles.inputFlex1}
                multiline
                numberOfLines={3}
                variant="filled"
              />
            </View>
            <Button
              title="Send request"
              variant="primary"
              size="sm"
              fullWidth
              onPress={() => {}}
              style={styles.sendButton}
            />
          </View>
        </Card>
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
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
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
  heading: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  headline: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    lineHeight: fontSize.xl * 1.2,
    marginBottom: spacing.sm,
  },
  subhead: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    lineHeight: fontSize.base * 1.6,
  },
  searchInput: {
    marginTop: spacing.lg,
  },
  accordion: {
    marginTop: spacing.lg,
  },
  accordionItem: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  accordionTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  accordionQuestion: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  accordionContent: {
    paddingVertical: spacing.sm,
    paddingBottom: spacing.lg,
  },
  accordionAnswer: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    lineHeight: fontSize.sm * 1.6,
  },
  contactCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.xl,
  },
  requestCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  cardContent: {
    gap: spacing.md,
  },
  cardTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  buttonRow: {
    gap: spacing.md,
  },
  formRow: {
    gap: spacing.md,
  },
  inputFlex1: {
    flex: 1,
  },
  sendButton: {
    marginTop: spacing.lg,
  },
});
