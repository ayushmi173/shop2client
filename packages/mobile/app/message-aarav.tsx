import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Button, Badge, Avatar } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import { spacing, fontSize, fontWeight, borderRadius } from '../src/theme/spacing';

const MESSAGES = [
  {
    id: '1',
    text: 'Hi Aarav, I have a leaking kitchen tap. Are you available today?',
    sender: 'me',
    time: '10:32 AM',
    status: 'sent',
  },
  {
    id: '2',
    text: 'Hi! Yes, I can help with that. Is the leak coming from the tap or the pipe beneath the sink?',
    sender: 'them',
    time: '10:34 AM',
    status: 'read',
  },
  {
    id: '3',
    text: "It's from the tap. Could you come around 2 PM?",
    sender: 'me',
    time: '10:36 AM',
    status: 'sent',
  },
  {
    id: '4',
    text: 'Absolutely. I can be there at 2:00 PM. The visit starts at ₹500, and I&rsquo;ll confirm the final cost before any work.',
    sender: 'them',
    time: '10:37 AM',
    status: 'read',
  },
];

export default function MessageAaravScreen() {
  const params = useLocalSearchParams<{ workerId?: string; name?: string }>();
  const workerName = params.name || 'Aarav Singh';
  const [messageText, setMessageText] = React.useState('');

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <View style={styles.headerBar}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back-outline" size={20} color={colors.primary[600]} />
            <Text style={styles.backText}>{workerName.split(' ')[0]}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Message {workerName.split(' ')[0]}</Text>
          <View style={styles.spacer} />
        </View>

        <Card variant="outlined" style={styles.contactCard}>
          <View style={styles.contactContent}>
            <Avatar imageUrl={undefined} firstName={workerName} size="md" />
            <View style={styles.contactInfo}>
              <View style={styles.contactNameRow}>
                <Text style={styles.contactName}>{workerName}</Text>
                <Badge label="Verified" variant="success" size="sm" />
              </View>
              <Text style={styles.contactRole}>Plumber &bull; Bengaluru</Text>
              <Text style={styles.contactStatus}>
                Usually replies in a few minutes
              </Text>
            </View>
          </View>
        </Card>

        <View style={styles.dateDivider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dateText}>Today</Text>
          <View style={styles.dividerLine} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.messagesContainer}
          style={styles.messagesScroll}
        >
          {MESSAGES.map((msg) => (
            <View
              key={msg.id}
              style={[
                styles.messageBubbleContainer,
                msg.sender === 'me' ? styles.messageBubbleMe : styles.messageBubbleThem,
              ]}
            >
              <View style={styles.messageContent}>
                {msg.sender === 'them' && (
                  <Avatar
                    imageUrl={undefined}
                    firstName={workerName.split(' ')[0]}
                    size="xs"
                  />
                )}
                <Text style={[styles.messageText, msg.sender === 'me' && styles.messageTextMe]}>
                  {msg.text}
                </Text>
                <View style={styles.messageMeta}>
                  <Text style={styles.messageTime}>{msg.time}</Text>
                  {msg.sender === 'me' && msg.status === 'read' && (
                    <Ionicons name="checkmark" size={14} color={colors.primary[600]} />
                  )}
                </View>
              </View>
              {msg.sender === 'me' && (
                <Avatar
                  imageUrl={undefined}
                  firstName='You'
                  size="xs"
                />
              )}
            </View>
          ))}
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>
              No messages yet. Send {workerName.split(' ')[0]} a message to get started.
            </Text>
          </View>
        </ScrollView>

        <View style={styles.safetyTip}>
          <Text style={styles.safetyText}>
            Keep communication and payments safe through MistriPe.
          </Text>
        </View>

        <View style={styles.actionButtons}>
          <Button
            title="View profile"
            variant="secondary"
            size="sm"
            fullWidth
            onPress={() => {}}
          />
          <Button
            title="Book a visit"
            variant="primary"
            size="sm"
            fullWidth
            onPress={() => router.push('/book-service')}
          />
        </View>

        <View style={styles.inputBar}>
          <Pressable style={styles.attachButton} onPress={() => {}}>
            <Ionicons name="attach-outline" size={20} color={colors.text.secondary} />
          </Pressable>
          <TextInput
            style={[styles.messageInput, { maxHeight: 80 }]}
            placeholder="Message {workerName.split(' ')[0]}&hellip;"
            placeholderTextColor={colors.text.tertiary}
            value={messageText}
            onChangeText={setMessageText}
            multiline
            textAlignVertical="center"
          />
          <Pressable style={styles.sendButton} onPress={() => {}}>
            <Ionicons name="send-outline" size={20} color={colors.primary[600]} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  keyboardView: {
    flex: 1,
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
  contactCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  contactContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  contactInfo: {
    flex: 1,
  },
  contactNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  contactName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  contactRole: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  contactStatus: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  dateDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border.light,
  },
  dateText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.text.secondary,
  },
  messagesScroll: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  messagesContainer: {
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  messageBubbleContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  messageBubbleMe: {
    flexDirection: 'row-reverse',
  },
  messageBubbleThem: {
    flexDirection: 'row',
  },
  messageContent: {
    maxWidth: '85%',
  },
  messageText: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    lineHeight: fontSize.sm * 1.5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.xl,
  },
  messageTextMe: {
    backgroundColor: colors.primary[50],
    color: colors.text.primary,
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  messageMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  messageTime: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
  },
  emptyText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  safetyTip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.md,
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.lg,
  },
  safetyText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  actionButtons: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    paddingBottom: Platform.OS === 'ios' ? spacing.xl : spacing.lg,
  },
  attachButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  messageInput: {
    flex: 1,
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text.primary,
    fontSize: fontSize.base,
    maxHeight: 80,
    textAlignVertical: 'center',
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary[600],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
