import React from 'react';
import { View, Text, Pressable, Image, StyleSheet } from 'react-native';
import { Button } from '../ui';
import { BrandMark } from './BrandMark';
import { colors } from '../../theme/colors';
import { spacing, fontSize, fontWeight } from '../../theme/spacing';

interface BrandHeaderProps {
  /** Show the signed-in avatar button instead of the Login button. */
  signedIn?: boolean;
  avatarUrl?: string | null;
  initial?: string;
  onPressProfile?: () => void;
  onPressLogin?: () => void;
  /** Hide the right-hand action entirely (screens that already offer sign in). */
  hideAction?: boolean;
}

/**
 * Brand row used at the top of every main screen (Discover Remix pattern):
 * sparkles mark + wordmark on the left, avatar or Login on the right.
 */
export function BrandHeader({
  signedIn = false,
  avatarUrl,
  initial,
  onPressProfile,
  onPressLogin,
  hideAction = false,
}: BrandHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <BrandMark />
        <Text style={styles.name}>MistriPe</Text>
      </View>

      {hideAction ? null : signedIn ? (
        <Pressable style={styles.avatar} onPress={onPressProfile} hitSlop={6}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarInitial}>{initial ?? 'U'}</Text>
          )}
        </Pressable>
      ) : (
        <Button title="Login" size="sm" onPress={onPressLogin ?? (() => {})} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  name: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.2,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.primary[700],
  },
});
