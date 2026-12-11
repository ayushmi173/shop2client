import React from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Button, Card, Input } from '../src/components/ui';
import { useAuthStore } from '../src/stores/auth';
import { colors } from '../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../src/theme/spacing';

export default function EditProfileScreen() {
  const { user, isAuthenticated, updateProfile } = useAuthStore();
  const [firstName, setFirstName] = React.useState(user?.firstName || '');
  const [lastName, setLastName] = React.useState(user?.lastName || '');
  const [email, setEmail] = React.useState(user?.email || '');
  const [avatarPreview, setAvatarPreview] = React.useState(
    user?.avatarUrl || '',
  );
  const [avatarData, setAvatarData] = React.useState<string | undefined>();
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!isAuthenticated) router.replace('/auth/login');
  }, [isAuthenticated]);

  const save = async () => {
    const trimmedFirstName = firstName.trim();
    if (trimmedFirstName.length < 2) {
      Alert.alert(
        'Check your name',
        'First name must be at least 2 characters.',
      );
      return;
    }
    const trimmedEmail = email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      Alert.alert(
        'Check your email',
        'Enter a valid email address or leave it blank.',
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await updateProfile({
        firstName: trimmedFirstName,
        lastName: lastName.trim(),
        email: trimmedEmail,
        ...(avatarData ? { avatarUrl: avatarData } : {}),
      });
      if (!saved) {
        Alert.alert('Could not save', 'Please try again in a moment.');
        return;
      }
      Alert.alert('Profile updated', 'Your profile details have been saved.', [
        { text: 'Done', onPress: () => router.back() },
      ]);
    } finally {
      setSaving(false);
    }
  };

  const choosePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Photo access needed',
        'Allow photo library access to choose a profile photo.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.55,
      base64: true,
    });
    const image = result.assets?.[0];
    if (result.canceled || !image) return;
    setAvatarPreview(image.uri);
    if (image.base64) {
      setAvatarData(
        `data:${image.mimeType || 'image/jpeg'};base64,${image.base64}`,
      );
    }
  };

  if (!user) return null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Button
            title="Back"
            variant="ghost"
            size="sm"
            leftIcon={
              <Ionicons
                name="chevron-back"
                size={18}
                color={colors.primary[600]}
              />
            }
            onPress={() => router.back()}
          />
          <Text style={styles.topTitle}>Edit profile</Text>
          <View style={styles.topSpacer} />
        </View>

        <View style={styles.intro}>
          <Pressable
            style={styles.photoPicker}
            onPress={choosePhoto}
            accessibilityRole="button"
          >
            {avatarPreview ? (
              <Image source={{ uri: avatarPreview }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitial}>
                  {user.firstName?.charAt(0)?.toUpperCase() || 'U'}
                </Text>
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={15} color={colors.white} />
            </View>
            <Text style={styles.photoLabel}>Change photo</Text>
          </Pressable>
          <Text style={styles.title}>Your details</Text>
          <Text style={styles.subtitle}>
            Keep your account information up to date.
          </Text>
        </View>

        <Card variant="outlined" style={styles.formCard}>
          <View style={styles.form}>
            <Input
              label="First name"
              value={firstName}
              onChangeText={setFirstName}
              placeholder="First name"
              autoCapitalize="words"
              maxLength={50}
            />
            <Input
              label="Last name"
              value={lastName}
              onChangeText={setLastName}
              placeholder="Last name (optional)"
              autoCapitalize="words"
              maxLength={50}
            />
            <Input
              label="Email address"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
          </View>
        </Card>

        <Card variant="outlined" style={styles.phoneCard}>
          <View style={styles.phoneIcon}>
            <Ionicons
              name="phone-portrait-outline"
              size={18}
              color={colors.primary[600]}
            />
          </View>
          <View style={styles.phoneCopy}>
            <Text style={styles.phoneLabel}>Verified mobile number</Text>
            <Text style={styles.phoneValue}>{user.phone}</Text>
            <Text style={styles.phoneHint}>
              For account security, contact support to change this number.
            </Text>
          </View>
          <Ionicons
            name="lock-closed-outline"
            size={16}
            color={colors.text.tertiary}
          />
        </Card>

        <Button
          title="Save changes"
          variant="primary"
          size="lg"
          onPress={save}
          loading={saving}
          fullWidth
          style={styles.saveButton}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing['5xl'] },
  topBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  topSpacer: { width: 56 },
  intro: { marginTop: spacing['2xl'], marginBottom: spacing.lg },
  photoPicker: { alignItems: 'center', marginBottom: spacing.lg },
  avatar: { width: 84, height: 84, borderRadius: 42 },
  avatarFallback: {
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.semibold,
    color: colors.primary[700],
  },
  cameraBadge: {
    position: 'absolute',
    top: 56,
    marginLeft: 58,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary[600],
    borderWidth: 2,
    borderColor: colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoLabel: {
    marginTop: spacing.xs,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
  },
  title: {
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
  },
  subtitle: {
    marginTop: spacing.xs,
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  formCard: { padding: spacing.lg },
  form: { gap: spacing.sm },
  phoneCard: {
    marginTop: spacing.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  phoneIcon: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneCopy: { flex: 1, gap: 2 },
  phoneLabel: { fontSize: fontSize.xs, color: colors.text.secondary },
  phoneValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  phoneHint: {
    fontSize: fontSize.xs,
    lineHeight: fontSize.xs * 1.4,
    color: colors.text.tertiary,
  },
  saveButton: { marginTop: spacing.xl },
});
