import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  DimensionValue,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { colors } from '../../theme/colors';
import { borderRadius, spacing } from '../../theme/spacing';

// Shared reduce-motion flag so individual Skeleton nodes don't re-query
// AccessibilityInfo on every mount.
let reduceMotionCached: boolean | null = null;

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  circle?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shimmering placeholder block for React Native.
 * Respects OS reduced-motion accessibility settings and uses native driver.
 */
export function Skeleton({
  width = '100%',
  height = 14,
  radius = borderRadius.md,
  circle = false,
  style,
}: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.65)).current;

  useEffect(() => {
    let active = true;
    let loop: Animated.CompositeAnimation | null = null;

    const startAnimation = (reduced: boolean) => {
      if (!active || reduced) {
        opacity.setValue(0.75);
        return;
      }
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 750,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0.45,
            duration: 750,
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
    };

    if (reduceMotionCached !== null) {
      startAnimation(reduceMotionCached);
    } else {
      AccessibilityInfo.isReduceMotionEnabled()
        .then((reduced) => {
          reduceMotionCached = reduced;
          startAnimation(reduced);
        })
        .catch(() => startAnimation(false));
    }

    return () => {
      active = false;
      loop?.stop();
    };
  }, [opacity]);

  const resolvedRadius = circle
    ? typeof height === 'number'
      ? height / 2
      : 9999
    : radius;

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.base,
        {
          width: circle ? height : width,
          height,
          borderRadius: resolvedRadius,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function SkeletonText({
  lines = 3,
  lineHeight = 12,
  gap = spacing.sm,
  style,
}: {
  lines?: number;
  lineHeight?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const widths: DimensionValue[] = ['100%', '92%', '84%', '72%'];
  return (
    <View style={[{ gap }, style]}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          width={
            idx === lines - 1 && lines > 1 ? '55%' : widths[idx % widths.length]
          }
          height={lineHeight}
        />
      ))}
    </View>
  );
}

export function WorkerCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Skeleton circle height={52} />
        <View style={styles.cardMeta}>
          <Skeleton width="65%" height={16} />
          <Skeleton width="45%" height={12} />
          <Skeleton width="35%" height={12} />
        </View>
      </View>
      <View style={styles.pillRow}>
        <Skeleton width={76} height={22} radius={999} />
        <Skeleton width={92} height={22} radius={999} />
      </View>
      <SkeletonText lines={2} />
      <View style={styles.cardFooter}>
        <Skeleton width={80} height={18} />
        <Skeleton width={96} height={34} radius={borderRadius.md} />
      </View>
    </View>
  );
}

export function WorkerGridCardSkeleton() {
  return (
    <View style={styles.gridCard}>
      <Skeleton width="100%" height={118} radius={0} />
      <View style={styles.gridBody}>
        <Skeleton width="72%" height={16} />
        <Skeleton width="58%" height={12} />
        <Skeleton width="45%" height={12} />
        <Skeleton width="40%" height={15} style={{ marginTop: 4 }} />
      </View>
    </View>
  );
}

export function WorkerGridSkeleton({
  count = 6,
  style,
}: {
  count?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.gridWrap, style]}>
      {Array.from({ length: count }).map((_, index) => (
        <WorkerGridCardSkeleton key={index} />
      ))}
    </View>
  );
}

export function ShimmerList({
  count = 4,
  renderItem = () => <WorkerCardSkeleton />,
  style,
}: {
  count?: number;
  renderItem?: (index: number) => React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.list, style]}>
      {Array.from({ length: count }).map((_, index) => (
        <React.Fragment key={index}>{renderItem(index)}</React.Fragment>
      ))}
    </View>
  );
}

export function RequestCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <Skeleton width="55%" height={16} />
        <Skeleton width={72} height={22} radius={999} />
      </View>
      <Skeleton width="40%" height={12} />
      <SkeletonText lines={2} />
      <View style={styles.cardFooter}>
        <Skeleton width={90} height={14} />
        <Skeleton width={104} height={34} radius={borderRadius.md} />
      </View>
    </View>
  );
}

export function MessageRowSkeleton() {
  return (
    <View style={styles.messageRow}>
      <Skeleton circle height={46} />
      <View style={styles.cardMeta}>
        <View style={styles.rowBetween}>
          <Skeleton width="48%" height={15} />
          <Skeleton width={42} height={11} />
        </View>
        <Skeleton width="82%" height={12} />
      </View>
    </View>
  );
}

export function ShimmerProfile() {
  return (
    <View style={styles.list}>
      <View style={styles.card}>
        <View style={styles.row}>
          <Skeleton circle height={68} />
          <View style={styles.cardMeta}>
            <Skeleton width="60%" height={18} />
            <Skeleton width="45%" height={13} />
            <Skeleton width="35%" height={13} />
          </View>
        </View>
        <SkeletonText lines={3} />
      </View>
      <View style={styles.kpiGrid}>
        {[0, 1, 2, 3].map((k) => (
          <View key={k} style={styles.kpiCard}>
            <Skeleton width="55%" height={12} />
            <Skeleton width="40%" height={22} />
          </View>
        ))}
      </View>
      <RequestCardSkeleton />
    </View>
  );
}

export function DashboardSkeleton() {
  return (
    <View style={styles.list}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ gap: spacing.xs, flex: 1 }}>
            <Skeleton width="55%" height={20} />
            <Skeleton width="38%" height={13} />
          </View>
          <Skeleton width={88} height={32} radius={999} />
        </View>
      </View>
      <View style={styles.kpiGrid}>
        {[0, 1, 2, 3].map((k) => (
          <View key={k} style={styles.kpiCard}>
            <Skeleton width="60%" height={12} />
            <Skeleton width="45%" height={24} />
          </View>
        ))}
      </View>
      <RequestCardSkeleton />
      <RequestCardSkeleton />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.secondary[200],
  },
  list: {
    width: '100%',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  card: {
    width: '100%',
    minHeight: 168,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.md,
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  pillRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    paddingTop: spacing.sm,
  },
  messageRow: {
    width: '100%',
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.md,
  },
  kpiGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  kpiCard: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 76,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.md,
    gap: spacing.sm,
    justifyContent: 'center',
  },
  gridWrap: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridCard: {
    width: '48%',
    marginBottom: spacing.md,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  gridBody: {
    padding: spacing.sm,
    gap: 6,
  },
});
