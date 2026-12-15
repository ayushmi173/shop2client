import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Alert,
  TextInput,
  Switch,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Card,
  Avatar,
  Badge,
  Button,
  VerifiedBadge,
} from '../../src/components/ui';
import { BrandHeader } from '../../src/components/layout/BrandHeader';
import { AddressAutocompleteField } from '../../src/components/location/AddressAutocompleteField';
import { api } from '../../src/lib/api';
import { triggerHaptic } from '../../src/lib/haptics';
import {
  LocationUnavailableError,
  detectCurrentLocation,
} from '../../src/lib/location';
import { useAuthStore } from '../../src/stores/auth';
import { colors } from '../../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../../src/theme/spacing';

interface RowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint?: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
}

function ListRow({ icon, label, hint, onPress, tone = 'default' }: RowProps) {
  const danger = tone === 'danger';
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={[styles.rowIcon, danger && styles.rowIconDanger]}>
        <Ionicons
          name={icon}
          size={18}
          color={danger ? colors.error[500] : colors.primary[600]}
        />
      </View>
      <View style={styles.rowBody}>
        <Text style={[styles.rowLabel, danger && { color: colors.error[500] }]}>
          {label}
        </Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
    </Pressable>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
  tint,
  fg,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  tint: string;
  fg: string;
}) {
  return (
    <Pressable style={styles.quickAction} onPress={onPress}>
      <View style={[styles.quickActionIcon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={20} color={fg} />
      </View>
      <Text style={styles.quickActionLabel}>{label}</Text>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { user, isAuthenticated, logout, appMode, setAppMode } = useAuthStore();
  const [savedAddresses, setSavedAddresses] = React.useState<
    Array<{
      id: string;
      label: string;
      address: string;
      latitude?: number | null;
      longitude?: number | null;
    }>
  >([]);
  const [addrLabel, setAddrLabel] = React.useState('Home');
  const [addrText, setAddrText] = React.useState('');
  const [addrCoords, setAddrCoords] = React.useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [addrBusy, setAddrBusy] = React.useState(false);
  const [addrLocating, setAddrLocating] = React.useState(false);
  const [voiceCallsEnabled, setVoiceCallsEnabled] = React.useState(true);
  const [voiceCallsSaving, setVoiceCallsSaving] = React.useState(false);

  const loadAddresses = React.useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await api.get<typeof savedAddresses>('/auth/addresses');
      if (Array.isArray(res.data)) setSavedAddresses(res.data);
    } catch {
      // Non-critical
    }
  }, [isAuthenticated]);

  React.useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  React.useEffect(() => {
    if (!isAuthenticated || user?.role !== 'WORKER') return;
    void api
      .get<{ voiceCalls?: boolean }>('/notification-preferences')
      .then((response) =>
        setVoiceCallsEnabled(response.data?.voiceCalls !== false),
      )
      .catch(() => {});
  }, [isAuthenticated, user?.role]);

  const updateVoiceCalls = async (enabled: boolean) => {
    setVoiceCallsEnabled(enabled);
    setVoiceCallsSaving(true);
    try {
      await api.patch('/notification-preferences', { voiceCalls: enabled });
    } catch {
      setVoiceCallsEnabled(!enabled);
      Alert.alert('Could not update setting', 'Please try again.');
    } finally {
      setVoiceCallsSaving(false);
    }
  };

  const handleAddAddress = async () => {
    if (!addrLabel.trim() || !addrText.trim()) return;
    setAddrBusy(true);
    try {
      await api.post('/auth/addresses', {
        label: addrLabel.trim(),
        address: addrText.trim(),
        ...(addrCoords ?? {}),
      });
      setAddrText('');
      setAddrCoords(null);
      await loadAddresses();
    } catch {
      Alert.alert('Could not save', 'Please try again.');
    } finally {
      setAddrBusy(false);
    }
  };

  /** Fill the address field with the device's current location and pin it. */
  const handleUseCurrentLocation = async () => {
    if (addrLocating) return;
    setAddrLocating(true);
    try {
      const detected = await detectCurrentLocation();
      setAddrText(
        detected.address ||
          detected.label ||
          `${detected.latitude.toFixed(5)}, ${detected.longitude.toFixed(5)}`,
      );
      setAddrCoords({
        latitude: detected.latitude,
        longitude: detected.longitude,
      });
    } catch (error) {
      Alert.alert(
        'Location unavailable',
        error instanceof LocationUnavailableError
          ? error.message
          : "We couldn't get your current location. Please try again.",
      );
    } finally {
      setAddrLocating(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    setAddrBusy(true);
    try {
      await api.delete(`/auth/addresses/${id}`);
      await loadAddresses();
    } finally {
      setAddrBusy(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.signedOutContent}
        >
          <BrandHeader hideAction />

          <View style={styles.signedOutHero}>
            <View style={styles.signedOutAvatar}>
              <Ionicons name="person" size={38} color={colors.primary[600]} />
            </View>
            <Text style={styles.signedOutTitle}>Your MistriPe account</Text>
            <Text style={styles.signedOutSubtitle}>
              Sign in to save professionals, track your bookings and message
              them directly.
            </Text>
          </View>

          <View style={styles.authActions}>
            <Button
              title="Continue with mobile number"
              variant="primary"
              size="lg"
              onPress={() => router.push('/auth/login')}
              fullWidth
            />
            <Button
              title="Create an account"
              variant="outline"
              size="lg"
              onPress={() => router.push('/auth/signup')}
              fullWidth
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>With an account</Text>
            <Card variant="outlined" padding="none">
              <View style={styles.benefitRow}>
                <View style={styles.benefitIcon}>
                  <Ionicons
                    name="heart-outline"
                    size={18}
                    color={colors.primary[600]}
                  />
                </View>
                <View style={styles.benefitBody}>
                  <Text style={styles.benefitTitle}>Save trusted pros</Text>
                  <Text style={styles.benefitText}>
                    Keep your favourite professionals one tap away.
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.benefitRow}>
                <View style={styles.benefitIcon}>
                  <Ionicons
                    name="calendar-outline"
                    size={18}
                    color={colors.primary[600]}
                  />
                </View>
                <View style={styles.benefitBody}>
                  <Text style={styles.benefitTitle}>Track your bookings</Text>
                  <Text style={styles.benefitText}>
                    See upcoming visits and past jobs in one place.
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.benefitRow}>
                <View style={styles.benefitIcon}>
                  <Ionicons
                    name="chatbubbles-outline"
                    size={18}
                    color={colors.primary[600]}
                  />
                </View>
                <View style={styles.benefitBody}>
                  <Text style={styles.benefitTitle}>
                    Message or call directly
                  </Text>
                  <Text style={styles.benefitText}>
                    Agree the job and the price before work starts.
                  </Text>
                </View>
              </View>
            </Card>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Explore</Text>
            <Card variant="outlined" padding="none">
              <ListRow
                icon="checkmark-done-outline"
                label="How it works"
                onPress={() => router.push('/how-it-works')}
              />
              <View style={styles.divider} />
              <ListRow
                icon="briefcase-outline"
                label="Become a pro"
                onPress={() => router.push('/become-a-pro')}
              />
              <View style={styles.divider} />
              <ListRow
                icon="headset-outline"
                label="Support"
                onPress={() => router.push('/support')}
              />
            </Card>
          </View>

          <Text style={styles.version}>MistriPe · Version 1.0.0</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const isWorker = appMode === 'WORKER';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <BrandHeader
          signedIn
          avatarUrl={user?.avatarUrl}
          initial={user?.firstName?.charAt(0)?.toUpperCase()}
          onPressProfile={() => {}}
        />

        {/* Identity hero */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.avatarWrap}>
              <Avatar
                imageUrl={user?.avatarUrl}
                firstName={user?.firstName || 'U'}
                lastName={user?.lastName}
                size="xl"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change profile"
                hitSlop={8}
                style={styles.avatarEditButton}
                onPress={() => router.push('/edit-profile')}
              >
                <Ionicons name="pencil" size={14} color={colors.white} />
              </Pressable>
            </View>
            <View style={styles.heroInfo}>
              <View style={styles.heroNameRow}>
                <Text style={styles.heroName} numberOfLines={1}>
                  {user?.firstName} {user?.lastName}
                </Text>
                {user?.isVerified && <VerifiedBadge size={16} />}
              </View>
              {user?.phone ? (
                <View style={styles.heroPhoneRow}>
                  <Ionicons
                    name="call-outline"
                    size={13}
                    color={colors.text.secondary}
                  />
                  <Text style={styles.heroPhone}>{user.phone}</Text>
                </View>
              ) : null}
              <View style={styles.heroBadges}>
                <Badge
                  label={isWorker ? 'Professional' : 'Customer'}
                  variant={isWorker ? 'success' : 'info'}
                />
                {user?.isVerified && <VerifiedBadge size={16} />}
              </View>
            </View>
          </View>

          <View style={styles.heroFooter}>
            <Ionicons
              name="shield-checkmark-outline"
              size={14}
              color={colors.primary[700]}
            />
            <Text style={styles.heroFooterText}>
              Your number stays private — pros never see it until you call.
            </Text>
          </View>
        </View>

        {/* Quick actions */}
        <View style={styles.quickRow}>
          {isWorker ? (
            <>
              <QuickAction
                icon="grid-outline"
                label="Dashboard"
                tint={colors.primary[50]}
                fg={colors.primary[600]}
                onPress={() => router.push('/(tabs)/dashboard')}
              />
              <QuickAction
                icon="card-outline"
                label="Plans"
                tint={colors.success[50]}
                fg={colors.success[600]}
                onPress={() => router.push('/subscribe')}
              />
              <QuickAction
                icon="document-text-outline"
                label="Verification"
                tint={colors.warning[50]}
                fg={colors.warning[600]}
                onPress={() => router.push('/document-upload')}
              />
            </>
          ) : (
            <>
              <QuickAction
                icon="heart-outline"
                label="Saved pros"
                tint={colors.primary[50]}
                fg={colors.primary[600]}
                onPress={() => router.push('/favorites')}
              />
              <QuickAction
                icon="checkmark-done-outline"
                label="How it works"
                tint={colors.success[50]}
                fg={colors.success[600]}
                onPress={() => router.push('/how-it-works')}
              />
              <QuickAction
                icon="headset-outline"
                label="Support"
                tint={colors.warning[50]}
                fg={colors.warning[600]}
                onPress={() => router.push('/support')}
              />
            </>
          )}
        </View>

        {user?.role === 'WORKER' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>App mode</Text>
            <Card variant="outlined" padding="none">
              <ListRow
                icon={isWorker ? 'person-outline' : 'briefcase-outline'}
                label={
                  isWorker ? 'Switch to customer view' : 'Switch to worker view'
                }
                hint={
                  isWorker
                    ? 'Browse and book services with this same account.'
                    : 'Return to your worker requests and schedule.'
                }
                onPress={() => {
                  triggerHaptic('medium');
                  const nextMode = isWorker ? 'USER' : 'WORKER';
                  void setAppMode(nextMode).then(() =>
                    router.replace(
                      nextMode === 'WORKER' ? '/(tabs)/dashboard' : '/(tabs)',
                    ),
                  );
                }}
              />
            </Card>
          </View>
        )}

        {!isWorker && user?.role !== 'WORKER' && (
          <Pressable
            style={styles.proCta}
            onPress={() => router.push('/become-a-pro')}
          >
            <View style={styles.proIcon}>
              <Ionicons
                name="briefcase-outline"
                size={20}
                color={colors.primary[700]}
              />
            </View>
            <View style={styles.proBody}>
              <Text style={styles.proTitle}>Earn with MistriPe</Text>
              <Text style={styles.proText}>
                List your services and get local customers.
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.primary[600]}
            />
          </Pressable>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Saved addresses</Text>
          <Card variant="outlined" padding="md">
            {savedAddresses.map((item) => (
              <View key={item.id} style={styles.savedAddrRow}>
                <View style={{ flex: 1 }}>
                  <View style={styles.savedAddrTitleRow}>
                    {typeof item.latitude === 'number' &&
                    typeof item.longitude === 'number' ? (
                      <Ionicons
                        name="location"
                        size={12}
                        color={colors.primary[600]}
                      />
                    ) : null}
                    <Text style={styles.savedAddrLabel}>{item.label}</Text>
                  </View>
                  <Text style={styles.savedAddrText}>{item.address}</Text>
                </View>
                <Pressable
                  onPress={() => void handleDeleteAddress(item.id)}
                  disabled={addrBusy}
                >
                  <Ionicons
                    name="trash-outline"
                    size={18}
                    color={colors.text.tertiary}
                  />
                </Pressable>
              </View>
            ))}
            <View style={styles.presetRow}>
              {['Home', 'Office', "Parents' Home"].map((preset) => (
                <Pressable
                  key={preset}
                  onPress={() => setAddrLabel(preset)}
                  style={[
                    styles.presetChip,
                    addrLabel === preset && styles.presetChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      addrLabel === preset && styles.presetChipTextActive,
                    ]}
                  >
                    {preset}
                  </Text>
                </Pressable>
              ))}
            </View>
            <AddressAutocompleteField
              accessibilityLabel="Full address"
              value={addrText}
              onChangeText={(text) => {
                setAddrText(text);
                if (addrCoords) setAddrCoords(null);
              }}
              onSelect={(place) => {
                if (
                  typeof place.latitude === 'number' &&
                  typeof place.longitude === 'number'
                ) {
                  setAddrCoords({
                    latitude: place.latitude,
                    longitude: place.longitude,
                  });
                }
              }}
              placeholder="Flat, street, area, city"
              placeholderTextColor={colors.text.tertiary}
              style={styles.addrInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use current location"
              onPress={() => void handleUseCurrentLocation()}
              disabled={addrLocating}
              style={styles.currentLocationButton}
            >
              <Ionicons
                name={addrCoords ? 'checkmark-circle' : 'locate-outline'}
                size={16}
                color={colors.primary[600]}
              />
              <Text style={styles.currentLocationText}>
                {addrLocating
                  ? 'Finding your location…'
                  : 'Use current location'}
              </Text>
            </Pressable>
            <Button
              title="Save address"
              size="sm"
              loading={addrBusy}
              disabled={!addrText.trim()}
              onPress={() => void handleAddAddress()}
            />
          </Card>
        </View>

        {user?.role === 'WORKER' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Booking alerts</Text>
            <Card variant="outlined" padding="md">
              <View style={styles.voicePreference}>
                <View style={styles.voicePreferenceText}>
                  <Text style={styles.savedAddrLabel}>
                    Automated booking calls
                  </Text>
                  <Text style={styles.rowHint}>
                    Receive a call if a service request is still waiting for
                    your response.
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Automated booking calls"
                  value={voiceCallsEnabled}
                  disabled={voiceCallsSaving}
                  onValueChange={(enabled) => void updateVoiceCalls(enabled)}
                  trackColor={{
                    false: colors.border.medium,
                    true: colors.primary[300],
                  }}
                  thumbColor={
                    voiceCallsEnabled ? colors.primary[700] : colors.white
                  }
                />
              </View>
            </Card>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Help</Text>
          <Card variant="outlined" padding="none">
            <ListRow
              icon="help-circle-outline"
              label="Help centre"
              hint="FAQs and support requests"
              onPress={() => router.push('/support')}
            />
            <View style={styles.divider} />
            <ListRow
              icon="checkmark-done-outline"
              label="How booking works"
              onPress={() => router.push('/how-it-works')}
            />
          </Card>
        </View>

        <Button
          title="Log out"
          variant="outline"
          size="lg"
          onPress={handleLogout}
          fullWidth
          style={styles.logoutButton}
        />

        <Text style={styles.version}>MistriPe · Version 1.0.0</Text>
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
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 120,
  },

  /* Signed out */
  signedOutContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 120,
  },
  signedOutHero: {
    alignItems: 'center',
    marginTop: spacing['3xl'],
    paddingHorizontal: spacing.md,
  },
  signedOutAvatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  signedOutTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
    marginTop: spacing.lg,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  signedOutSubtitle: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    marginTop: spacing.sm,
    textAlign: 'center',
    lineHeight: 23,
  },
  authActions: {
    gap: spacing.md,
    marginTop: spacing['2xl'],
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  benefitIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitBody: {
    flex: 1,
  },
  benefitTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  benefitText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    marginTop: 2,
    lineHeight: 17,
  },

  /* Signed in */
  hero: {
    marginTop: spacing.xl,
    borderRadius: borderRadius['2xl'],
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    padding: spacing.lg,
    gap: spacing.lg,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarEditButton: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[600],
    borderWidth: 2,
    borderColor: colors.white,
  },
  heroInfo: {
    flex: 1,
    gap: 4,
  },
  heroNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  heroName: {
    flexShrink: 1,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.3,
  },
  heroPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  heroPhone: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  heroBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 4,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.primary[100],
    paddingTop: spacing.md,
  },
  heroFooterText: {
    flex: 1,
    fontSize: fontSize.xs,
    color: colors.primary[700],
    lineHeight: 16,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
    textAlign: 'center',
  },
  proCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  proIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  proBody: {
    flex: 1,
  },
  proTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  proText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },

  /* Shared sections */
  section: {
    marginTop: spacing.xl,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconDanger: {
    backgroundColor: colors.error[50],
  },
  rowBody: {
    flex: 1,
  },
  rowLabel: {
    fontSize: fontSize.base,
    color: colors.text.primary,
  },
  rowHint: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: spacing['4xl'],
  },
  logoutButton: {
    marginTop: spacing['2xl'],
  },
  savedAddrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  savedAddrTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  savedAddrLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.primary[700],
  },
  voicePreference: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  voicePreferenceText: { flex: 1, gap: spacing.xs },
  savedAddrText: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    marginTop: 2,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  presetChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.medium,
    backgroundColor: colors.background.primary,
  },
  presetChipActive: {
    borderColor: colors.primary[600],
    backgroundColor: colors.primary[50],
  },
  presetChipText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  presetChipTextActive: {
    color: colors.primary[700],
    fontWeight: fontWeight.semibold,
  },
  currentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: spacing.xs,
    marginTop: -spacing.xs,
    marginBottom: spacing.sm,
  },
  currentLocationText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
  },
  addrInput: {
    borderWidth: 1,
    borderColor: colors.border.medium,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.sm,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  version: {
    textAlign: 'center',
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
    paddingVertical: spacing.xl,
  },
});
