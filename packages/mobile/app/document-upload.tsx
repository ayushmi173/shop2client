import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Platform,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Card, Button } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import { spacing, fontSize, fontWeight, borderRadius } from '../src/theme/spacing';

export default function DocumentUploadScreen() {
  const [selfieUri, setSelfieUri] = React.useState<string | null>(null);
  const [aadhaarFrontUri, setAadhaarFrontUri] = React.useState<string | null>(null);
  const [aadhaarBackUri, setAadhaarBackUri] = React.useState<string | null>(null);
  const [termsChecked, setTermsChecked] = React.useState(false);
  const [uploading, setUploading] = React.useState<'selfie' | 'front' | 'back' | null>(null);

  const pickImage = async (type: 'selfie' | 'front' | 'back') => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera access is needed for verification');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: type === 'selfie' ? [1, 1] : [16, 10],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    setUploading(type);
    setTimeout(() => {
      if (type === 'selfie') setSelfieUri(result.assets[0].uri);
      else if (type === 'front') setAadhaarFrontUri(result.assets[0].uri);
      else setAadhaarBackUri(result.assets[0].uri);
      setUploading(null);
    }, 800);
  };

  const canSubmit = Boolean(selfieUri && aadhaarFrontUri && aadhaarBackUri && termsChecked);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headerBar}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back-outline" size={20} color={colors.primary[600]} />
            <Text style={styles.backText}>Your profile</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Verify identity</Text>
          <View style={styles.spacer} />
        </View>

        <View style={styles.progress}>
          <View style={styles.progressRow}>
            <Text style={styles.progressLabel}>Step 2 of 3</Text>
            <Text style={styles.progressSub}>Identity verification</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: '66.6%' }]} />
          </View>
        </View>

        <View style={styles.heading}>
          <Text style={styles.headline}>Let&rsquo;s verify it&rsquo;s you</Text>
          <Text style={styles.subhead}>
            We verify every worker to help keep bookings safe.
          </Text>
        </View>

        <View style={styles.alertBox}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary[600]} />
          <Text style={styles.alertText}>
            Your documents are encrypted and only used for verification.
          </Text>
        </View>

        <Card variant="outlined" style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Selfie</Text>
            <Text style={styles.cardSubtitle}>Required</Text>
          </View>
          <View style={styles.uploadPreview}>
            {selfieUri ? (
              <View style={styles.previewWrapper}>
                <Image source={{ uri: selfieUri }} style={styles.previewImage} />
                <Pressable style={styles.retakeButton} onPress={() => pickImage('selfie')}>
                  <Ionicons name="refresh" size={16} color={colors.white} />
                  <Text style={styles.retakeText}>Retake</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.emptyPreview}>
                <Ionicons name="camera-outline" size={32} color={colors.text.tertiary} />
                <Ionicons name="person-outline" size={32} color={colors.text.tertiary} />
              </View>
            )}
            <Text style={styles.uploadHint}>Take a clear selfie in good light</Text>
            <Button
              title={uploading === 'selfie' ? 'Capturing&hellip;' : 'Open camera'}
              variant="primary"
              size="sm"
              fullWidth
              onPress={() => pickImage('selfie')}
              disabled={uploading === 'selfie'}
            />
          </View>
        </Card>

        <Card variant="outlined" style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Aadhaar ID</Text>
            <Text style={styles.cardSubtitle}>
              Your Aadhaar number is masked after review.
            </Text>
          </View>
          <View style={styles.sidesGrid}>
            <View style={styles.sideCard}>
              <Text style={styles.sideTitle}>Front side</Text>
              <View style={styles.sidePreview}>
                {aadhaarFrontUri ? (
                  <Image source={{ uri: aadhaarFrontUri }} style={styles.sideImage} />
                ) : (
                  <View style={styles.sideEmpty}>
                    <Ionicons name="cloud-upload-outline" size={24} color={colors.text.tertiary} />
                    <Text style={styles.sideEmptyText}>Uploaded</Text>
                  </View>
                )}
              </View>
              <Button
                title="Take photo"
                variant="outline"
                size="sm"
                fullWidth
                onPress={() => pickImage('front')}
                disabled={uploading === 'front'}
              />
              <Button
                title="Choose file"
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => {}}
              />
            </View>
            <View style={styles.sideCard}>
              <Text style={styles.sideTitle}>Back side</Text>
              <View style={styles.sidePreview}>
                {aadhaarBackUri ? (
                  <Image source={{ uri: aadhaarBackUri }} style={styles.sideImage} />
                ) : (
                  <View style={styles.sideEmpty}>
                    <Ionicons name="cloud-upload-outline" size={24} color={colors.text.tertiary} />
                    <Text style={styles.sideEmptyText}>Uploaded</Text>
                  </View>
                )}
              </View>
              <Button
                title="Take photo"
                variant="outline"
                size="sm"
                fullWidth
                onPress={() => pickImage('back')}
                disabled={uploading === 'back'}
              />
              <Button
                title="Choose file"
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => {}}
              />
            </View>
          </View>
          {aadhaarFrontUri && aadhaarBackUri && (
            <View style={styles.maskedInfo}>
              <Ionicons name="cloud-upload-outline" size={16} color={colors.primary[600]} />
              <View>
                <Text style={styles.maskedTitle}>Aadhaar number detected</Text>
                <Text style={styles.maskedValue}>&bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull; 4821</Text>
                <Text style={styles.maskedHint}>Auto-filled from front image</Text>
              </View>
            </View>
          )}
        </Card>

        <Card variant="outlined" style={styles.panCard}>
          <View style={styles.cardRow}>
            <View style={styles.panInfo}>
              <Ionicons name="document-text-outline" size={20} color={colors.text.secondary} />
              <View>
                <Text style={styles.panTitle}>PAN card</Text>
                <Text style={styles.panHint}>Optional</Text>
              </View>
            </View>
            <Button title="Add PAN card" variant="outline" size="sm" onPress={() => {}} />
          </View>
        </Card>

        <View style={styles.termsCard}>
          <View style={styles.termsRow}>
            <Pressable style={[styles.checkbox, termsChecked && styles.checkboxChecked]} onPress={() => setTermsChecked(!termsChecked)}>
              {termsChecked && <Ionicons name="checkmark" size={16} color={colors.white} />}
            </Pressable>
            <Text style={styles.termsLabel} numberOfLines={2}>
              I confirm these documents are mine and the information is accurate.
            </Text>
          </View>
          <View style={styles.termsActions}>
            <Button
              title="Submit for verification"
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => {
                if (!canSubmit) {
                  Alert.alert(
                    'Upload your selfie and both Aadhaar sides to continue.'
                  );
                  return;
                }
                Alert.alert('Submitted', 'Your documents are ready for review.');
              }}
              disabled={!canSubmit}
            />
            <Text style={styles.termsHint}>Upload your selfie and both Aadhaar sides to continue.</Text>
          </View>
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
  progress: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  progressLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  progressSub: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  progressTrack: {
    height: 2,
    backgroundColor: colors.background.secondary,
    borderRadius: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: 2,
    backgroundColor: colors.primary[600],
    borderRadius: 1,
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
  alertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: `${colors.primary[50]}`,
    borderWidth: 1,
    borderColor: colors.primary[100],
    borderRadius: borderRadius.lg,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  alertText: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    flex: 1,
  },
  card: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  cardTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  cardSubtitle: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  uploadPreview: {
    gap: spacing.md,
  },
  previewWrapper: {
    position: 'relative',
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    height: 150,
    backgroundColor: colors.background.secondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  retakeButton: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
  },
  retakeText: {
    fontSize: fontSize.sm,
    color: colors.white,
    fontWeight: fontWeight.medium,
  },
  emptyPreview: {
    height: 150,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  uploadHint: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  sidesGrid: {
    gap: spacing.md,
    flexDirection: 'row',
  },
  sideCard: {
    flex: 1,
  },
  sideTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  sidePreview: {
    height: 120,
    borderRadius: borderRadius.lg,
    backgroundColor: `${colors.secondary[50]}`,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  sideImage: {
    width: '100%',
    height: '100%',
    borderRadius: borderRadius.lg,
  },
  sideEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  sideEmptyText: {
    fontSize: fontSize.xs,
    color: colors.primary[600],
    fontWeight: fontWeight.medium,
  },
  maskedInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: `${colors.primary[50]}`,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.primary[100],
    marginTop: spacing.lg,
  },
  maskedTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  maskedValue: {
    fontFamily: 'monospace',
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginTop: 2,
  },
  maskedHint: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  panCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
  },
  panInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  panTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  panHint: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  termsCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border.medium,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    flexShrink: 0,
  },
  checkboxChecked: {
    backgroundColor: colors.primary[600],
    borderColor: colors.primary[600],
  },
  termsLabel: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    lineHeight: fontSize.sm * 1.5,
    flex: 1,
  },
  termsActions: {
    gap: spacing.md,
  },
  termsHint: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    textAlign: 'center',
  },
});
