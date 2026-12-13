import { Platform, Vibration } from 'react-native';

/**
 * Lightweight haptic feedback helper. Uses subtle native vibration on mobile
 * and no-ops on web so callers never need platform checks.
 */
export function triggerHaptic(type: 'light' | 'medium' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  try {
    const duration = type === 'success' ? 20 : type === 'medium' ? 14 : 8;
    Vibration.vibrate(duration);
  } catch {
    // Ignore on devices without vibration hardware.
  }
}
