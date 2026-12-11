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
  TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Card, Button } from '../src/components/ui';
import { api } from '../src/lib/api';
import { colors } from '../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../src/theme/spacing';

interface WorkerDocument {
  id: string;
  documentType: string;
  documentUrl: string;
  panNumber?: string | null;
  isVerified: boolean;
  rejectionReason?: string | null;
  verifiedAt?: string | null;
}

export default function DocumentUploadScreen() {
  const [selfieUri, setSelfieUri] = React.useState<string | null>(null);
  const [aadhaarFrontUri, setAadhaarFrontUri] = React.useState<string | null>(
    null,
  );
  const [aadhaarBackUri, setAadhaarBackUri] = React.useState<string | null>(
    null,
  );
  const [panUri, setPanUri] = React.useState<string | null>(null);
  const [panNumber, setPanNumber] = React.useState('');
  const [termsChecked, setTermsChecked] = React.useState(false);
  const [uploading, setUploading] = React.useState<
    'selfie' | 'front' | 'back' | 'pan' | null
  >(null);
  const [documents, setDocuments] = React.useState<WorkerDocument[]>([]);
  const [uploadedUrls, setUploadedUrls] = React.useState<
    Partial<Record<'selfie' | 'front' | 'back' | 'pan', string>>
  >({});
  const [loadingDocuments, setLoadingDocuments] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const existingDocument = (type: string) =>
    documents.find((document) => document.documentType === type);
  const documentStatus = (type: string) => {
    const document = existingDocument(type);
    if (!document) return 'Not submitted';
    if (document.isVerified) return 'Verified';
    if (document.rejectionReason) return 'Needs update';
    return 'Under review';
  };

  React.useEffect(() => {
    api
      .get<WorkerDocument[]>('/workers/me/documents')
      .then((response) => {
        const existing = response.data ?? [];
        setDocuments(existing);
        const newest = (type: string) =>
          existing.find((document) => document.documentType === type)
            ?.documentUrl;
        setSelfieUri(newest('SELFIE') ?? null);
        setAadhaarFrontUri(newest('AADHAAR_FRONT') ?? null);
        setAadhaarBackUri(newest('AADHAAR_BACK') ?? null);
        setPanUri(newest('PAN_CARD') ?? null);
        setPanNumber(
          existing.find((document) => document.documentType === 'PAN_CARD')
            ?.panNumber ?? '',
        );
      })
      .catch((error: any) => {
        Alert.alert(
          'Could not load documents',
          error?.error?.message || 'Please try again.',
        );
      })
      .finally(() => setLoadingDocuments(false));
  }, []);

  const uploadImage = async (uri: string, kind: 'avatar' | 'document') => {
    const formData = new FormData();
    const filename = `${kind}-${Date.now()}.jpg`;
    if (Platform.OS === 'web') {
      const blob = await fetch(uri).then((response) => response.blob());
      formData.append('file', blob, filename);
    } else {
      formData.append('file', {
        uri,
        name: filename,
        type: 'image/jpeg',
      } as any);
    }
    const response = await api.upload<{ url: string }>(
      `/uploads/${kind}`,
      formData,
    );
    if (!response.success || !response.data?.url)
      throw new Error('Upload failed');
    return response.data.url;
  };

  const pickImage = async (
    type: 'selfie' | 'front' | 'back' | 'pan',
    useCamera = true,
  ) => {
    if (useCamera) {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Camera access is needed to take a document photo.',
        );
        return;
      }
    }
    const options = {
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect:
        type === 'selfie'
          ? ([1, 1] as [number, number])
          : ([16, 10] as [number, number]),
      quality: 0.8,
    };
    const result = useCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets[0]) return;
    const uri = result.assets[0].uri;
    if (type === 'selfie') setSelfieUri(uri);
    else if (type === 'front') setAadhaarFrontUri(uri);
    else if (type === 'back') setAadhaarBackUri(uri);
    else setPanUri(uri);
    setUploading(type);
    try {
      const url = await uploadImage(
        uri,
        type === 'selfie' ? 'avatar' : 'document',
      );
      setUploadedUrls((current) => ({ ...current, [type]: url }));
    } catch (error: any) {
      Alert.alert(
        'Upload failed',
        error?.error?.message || 'Could not upload this image. Please retry.',
      );
    } finally {
      setUploading(null);
    }
  };

  const canSubmit = Boolean(
    (Object.keys(uploadedUrls).length > 0 || panNumber.trim().length > 0) &&
      termsChecked &&
      !loadingDocuments &&
      !uploading &&
      !submitting,
  );

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await api.patch('/workers/me/documents', {
        ...(uploadedUrls.selfie ? { selfieImage: uploadedUrls.selfie } : {}),
        ...(uploadedUrls.front
          ? { aadhaarFrontImage: uploadedUrls.front }
          : {}),
        ...(uploadedUrls.back ? { aadhaarBackImage: uploadedUrls.back } : {}),
        ...(uploadedUrls.pan ? { panImage: uploadedUrls.pan } : {}),
        ...(panNumber.trim()
          ? { panNumber: panNumber.trim().toUpperCase() }
          : {}),
      });
      Alert.alert(
        'Documents submitted',
        'Your updated documents are now pending review.',
        [{ text: 'OK', onPress: () => router.back() }],
      );
    } catch (error: any) {
      Alert.alert(
        'Submission failed',
        error?.error?.message || 'Could not submit documents.',
      );
    } finally {
      setSubmitting(false);
    }
  };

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
              router.canGoBack() ? router.back() : router.replace('/profile')
            }
          >
            <Ionicons
              name="chevron-back-outline"
              size={20}
              color={colors.primary[600]}
            />
            <Text style={styles.backText}>Your profile</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Verify identity</Text>
          <View style={styles.spacer} />
        </View>

        <View style={styles.progress}>
          <View style={styles.progressRow}>
            <Text style={styles.progressLabel}>Identity documents</Text>
            <Text style={styles.progressSub}>
              {loadingDocuments
                ? 'Loading saved documents…'
                : 'Your saved documents are shown below'}
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: '100%' }]} />
          </View>
        </View>

        <View style={styles.heading}>
          <Text style={styles.headline}>Let&rsquo;s verify it&rsquo;s you</Text>
          <Text style={styles.subhead}>
            We verify every worker to help keep bookings safe.
          </Text>
        </View>

        <View style={styles.alertBox}>
          <Ionicons
            name="shield-checkmark-outline"
            size={16}
            color={colors.primary[600]}
          />
          <Text style={styles.alertText}>
            Your documents are encrypted and only used for verification.
          </Text>
        </View>

        <Card variant="outlined" style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Selfie</Text>
            <Text style={styles.cardSubtitle}>{documentStatus('SELFIE')}</Text>
          </View>
          <View style={styles.uploadPreview}>
            {selfieUri ? (
              <View style={styles.previewWrapper}>
                <Image
                  source={{ uri: selfieUri }}
                  style={styles.previewImage}
                />
                <Pressable
                  style={styles.retakeButton}
                  onPress={() => pickImage('selfie')}
                >
                  <Ionicons name="refresh" size={16} color={colors.white} />
                  <Text style={styles.retakeText}>Retake</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.emptyPreview}>
                <Ionicons
                  name="camera-outline"
                  size={32}
                  color={colors.text.tertiary}
                />
                <Ionicons
                  name="person-outline"
                  size={32}
                  color={colors.text.tertiary}
                />
              </View>
            )}
            <Text style={styles.uploadHint}>
              Take a clear selfie in good light
            </Text>
            <Button
              title={
                uploading === 'selfie' ? 'Uploading…' : 'Take or replace selfie'
              }
              variant="primary"
              size="sm"
              fullWidth
              onPress={() => void pickImage('selfie')}
              disabled={uploading === 'selfie'}
            />
          </View>
          {existingDocument('SELFIE')?.rejectionReason ? (
            <Text style={styles.rejectionText}>
              {existingDocument('SELFIE')?.rejectionReason}
            </Text>
          ) : null}
        </Card>

        <Card variant="outlined" style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Aadhaar ID</Text>
            <Text style={styles.cardSubtitle}>
              Saved images are shown here. Replace only the side that needs an
              update.
            </Text>
          </View>
          <View style={styles.sidesGrid}>
            <View style={styles.sideCard}>
              <Text style={styles.sideTitle}>
                Front · {documentStatus('AADHAAR_FRONT')}
              </Text>
              <View style={styles.sidePreview}>
                {aadhaarFrontUri ? (
                  <Image
                    source={{ uri: aadhaarFrontUri }}
                    style={styles.sideImage}
                  />
                ) : (
                  <View style={styles.sideEmpty}>
                    <Ionicons
                      name="cloud-upload-outline"
                      size={24}
                      color={colors.text.tertiary}
                    />
                    <Text style={styles.sideEmptyText}>Not uploaded</Text>
                  </View>
                )}
              </View>
              <Button
                title={uploading === 'front' ? 'Uploading…' : 'Take photo'}
                variant="outline"
                size="sm"
                fullWidth
                onPress={() => void pickImage('front')}
                disabled={uploading === 'front'}
              />
              <Button
                title="Choose file"
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => void pickImage('front', false)}
              />
            </View>
            <View style={styles.sideCard}>
              <Text style={styles.sideTitle}>
                Back · {documentStatus('AADHAAR_BACK')}
              </Text>
              <View style={styles.sidePreview}>
                {aadhaarBackUri ? (
                  <Image
                    source={{ uri: aadhaarBackUri }}
                    style={styles.sideImage}
                  />
                ) : (
                  <View style={styles.sideEmpty}>
                    <Ionicons
                      name="cloud-upload-outline"
                      size={24}
                      color={colors.text.tertiary}
                    />
                    <Text style={styles.sideEmptyText}>Not uploaded</Text>
                  </View>
                )}
              </View>
              <Button
                title={uploading === 'back' ? 'Uploading…' : 'Take photo'}
                variant="outline"
                size="sm"
                fullWidth
                onPress={() => void pickImage('back')}
                disabled={uploading === 'back'}
              />
              <Button
                title="Choose file"
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => void pickImage('back', false)}
              />
            </View>
          </View>
          {existingDocument('AADHAAR_FRONT')?.rejectionReason ? (
            <Text style={styles.rejectionText}>
              Front: {existingDocument('AADHAAR_FRONT')?.rejectionReason}
            </Text>
          ) : null}
          {existingDocument('AADHAAR_BACK')?.rejectionReason ? (
            <Text style={styles.rejectionText}>
              Back: {existingDocument('AADHAAR_BACK')?.rejectionReason}
            </Text>
          ) : null}
        </Card>

        <Card variant="outlined" style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>PAN card</Text>
            <Text style={styles.cardSubtitle}>
              Optional · {documentStatus('PAN_CARD')}
            </Text>
          </View>
          <View style={styles.sidePreview}>
            {panUri ? (
              <Image source={{ uri: panUri }} style={styles.sideImage} />
            ) : (
              <View style={styles.sideEmpty}>
                <Ionicons
                  name="card-outline"
                  size={24}
                  color={colors.text.tertiary}
                />
                <Text style={styles.sideEmptyText}>Not uploaded</Text>
              </View>
            )}
          </View>
          <Button
            title={
              uploading === 'pan' ? 'Uploading…' : 'Take or choose PAN photo'
            }
            variant="outline"
            size="sm"
            fullWidth
            onPress={() => void pickImage('pan', false)}
            disabled={uploading === 'pan'}
          />
          <TextInput
            value={panNumber}
            onChangeText={(value) =>
              setPanNumber(value.toUpperCase().slice(0, 10))
            }
            placeholder="ABCDE1234F"
            autoCapitalize="characters"
            maxLength={10}
            style={styles.panInput}
            placeholderTextColor={colors.text.tertiary}
          />
          <Text style={styles.termsHint}>
            Used for payouts and tax details. It is reviewed with your identity
            documents.
          </Text>
        </Card>

        <View style={styles.termsCard}>
          <View style={styles.termsRow}>
            <Pressable
              style={[styles.checkbox, termsChecked && styles.checkboxChecked]}
              onPress={() => setTermsChecked(!termsChecked)}
            >
              {termsChecked && (
                <Ionicons name="checkmark" size={16} color={colors.white} />
              )}
            </Pressable>
            <Text style={styles.termsLabel} numberOfLines={2}>
              I confirm these documents are mine and the information is
              accurate.
            </Text>
          </View>
          <View style={styles.termsActions}>
            <Button
              title={submitting ? 'Submitting…' : 'Submit updated documents'}
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => void handleSubmit()}
              disabled={!canSubmit}
            />
            <Text style={styles.termsHint}>
              Upload your selfie and both Aadhaar sides to continue.
            </Text>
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
  panInput: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.base,
    letterSpacing: 2,
    color: colors.text.primary,
    backgroundColor: colors.background.primary,
  },
  rejectionText: {
    marginTop: spacing.sm,
    color: colors.error[600],
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
});
