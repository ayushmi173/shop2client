/**
 * Shared Twitter-style verified badge used across web and mobile.
 * The mobile app uses the same source image from `packages/mobile/assets`.
 */
export function VerifiedBadge({
  className,
  size = 16,
  label = 'Verified professional',
}: {
  className?: string;
  size?: number;
  label?: string;
}) {
  return (
    <img
      src="/brand/verified-badge.png"
      alt={label}
      width={size}
      height={size}
      className={`inline-block shrink-0 object-contain align-[-0.125em] ${
        className ?? ''
      }`}
      draggable={false}
    />
  );
}
