import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { fontSize, fontWeight, spacing } from '../../theme/spacing';

type Listener = (offline: boolean) => void;
const listeners = new Set<Listener>();
let currentOffline = false;

export function notifyNetworkStatus(offline: boolean) {
  if (currentOffline === offline) return;
  currentOffline = offline;
  listeners.forEach((fn) => fn(offline));
}

export function NetworkBanner() {
  const [offline, setOffline] = useState(currentOffline);

  useEffect(() => {
    const listener: Listener = (next) => setOffline(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (!offline) return null;

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <View style={styles.row}>
        <Ionicons
          name="cloud-offline-outline"
          size={16}
          color={colors.warning[700]}
        />
        <Text style={styles.text}>
          Connection issue — check your network and try again.
        </Text>
      </View>
      <Pressable onPress={() => notifyNetworkStatus(false)} hitSlop={8}>
        <Ionicons name="close" size={16} color={colors.warning[700]} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.warning[50],
    borderBottomWidth: 1,
    borderBottomColor: colors.warning[500],
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  text: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.warning[700],
    flex: 1,
  },
});
