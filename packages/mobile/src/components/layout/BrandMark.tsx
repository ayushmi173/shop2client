import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

/** Small, unboxed sparkle mark used beside the MistriPe wordmark. */
export function BrandMark() {
  return (
    <Ionicons
      name="sparkles"
      size={18}
      color={colors.primary[600]}
      accessibilityLabel="MistriPe"
    />
  );
}
