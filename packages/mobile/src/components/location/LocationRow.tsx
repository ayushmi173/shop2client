import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { fontSize, spacing } from '../../theme/spacing';

/**
 * Tappable location row used at the top of Home and Explore. Tapping asks for
 * the device location; a spinner replaces the target icon while it resolves.
 */
export function LocationRow({
  label,
  locating = false,
  onPress,
  style,
}: {
  label: string;
  locating?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      style={[styles.row, style]}
      onPress={onPress}
      disabled={locating}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`Location: ${label}. Tap to use your current location.`}
    >
      <Ionicons name="location" size={15} color={colors.primary[600]} />
      <Text style={styles.text} numberOfLines={1}>
        {label}
      </Text>
      {locating ? (
        <ActivityIndicator size="small" color={colors.primary[600]} />
      ) : (
        <Ionicons name="locate-outline" size={15} color={colors.primary[600]} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  text: {
    flexShrink: 1,
    minWidth: 0,
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
});
