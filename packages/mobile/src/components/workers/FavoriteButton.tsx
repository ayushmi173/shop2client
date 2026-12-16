import React, { useEffect } from 'react';
import { Alert, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuthStore } from '../../stores/auth';
import { useFavoritesStore } from '../../stores/favorites';
import { triggerHaptic } from '../../lib/haptics';
import { colors } from '../../theme/colors';

interface FavoriteButtonProps {
  workerId: string;
  size?: number;
}

export function FavoriteButton({ workerId, size = 20 }: FavoriteButtonProps) {
  const { isAuthenticated } = useAuthStore();
  const { ids, loaded, togglingId, fetchFavoriteIds, toggleFavorite } =
    useFavoritesStore();
  const saved = ids.includes(workerId);

  useEffect(() => {
    if (isAuthenticated && !loaded) {
      void fetchFavoriteIds();
    }
  }, [isAuthenticated, loaded, fetchFavoriteIds]);

  const handlePress = async () => {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please login to save favorites', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/auth/login') },
      ]);
      return;
    }

    triggerHaptic('light');
    try {
      await toggleFavorite(workerId);
    } catch {
      Alert.alert('Error', 'Failed to update favorite');
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      hitSlop={8}
      disabled={togglingId === workerId}
      style={styles.button}
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={saved ? 'Remove from saved workers' : 'Save worker'}
    >
      <Ionicons
        name={saved ? 'heart' : 'heart-outline'}
        size={size}
        color={saved ? colors.error[500] : colors.text.tertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
