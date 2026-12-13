import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors } from '../../theme/colors';
import { borderRadius, shadows, spacing } from '../../theme/spacing';

interface AiFabProps {
  bottom?: number;
}

/**
 * Round floating button that opens the AI intake screen. It sits above the tab
 * bar, keeps a 56px touch target and gives a small press feedback.
 */
export function AiFab({ bottom = spacing.lg }: AiFabProps) {
  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      <Pressable
        onPress={() => router.push('/ai')}
        accessibilityRole="button"
        accessibilityLabel="Ask MistriPe AI"
        accessibilityHint="Describe a problem and find the right professional"
        hitSlop={8}
        style={({ pressed }) => [
          styles.button,
          pressed && styles.buttonPressed,
        ]}
      >
        <Ionicons name="sparkles" size={26} color={colors.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: spacing.lg,
    alignItems: 'flex-end',
  },
  button: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[600],
    borderWidth: 2,
    borderColor: colors.white,
    ...shadows.lg,
  },
  buttonPressed: {
    transform: [{ scale: 0.94 }],
    backgroundColor: colors.primary[700],
  },
});
