import { Image, type ImageStyle } from 'react-native';

const verifiedBadge = require('../../../assets/verified-badge.png');

/** Shared verified seal — matches the web badge exactly. */
export function VerifiedBadge({
  size = 16,
  accessibilityLabel = 'Verified professional',
  style,
}: {
  size?: number;
  accessibilityLabel?: string;
  style?: ImageStyle;
}) {
  return (
    <Image
      source={verifiedBadge}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    />
  );
}
