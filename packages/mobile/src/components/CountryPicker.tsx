import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  FlatList,
  StyleSheet,
  TextInput,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { spacing, fontSize, borderRadius } from '../theme/spacing';

export type Country = { code: string; name: string; dial: string; flag: string };

export const COUNTRIES: Country[] = [
  { code: 'IN', name: 'India', dial: '+91', flag: '🇮🇳' },
  { code: 'US', name: 'United States', dial: '+1', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', dial: '+44', flag: '🇬🇧' },
  { code: 'AE', name: 'United Arab Emirates', dial: '+971', flag: '🇦🇪' },
  { code: 'SA', name: 'Saudi Arabia', dial: '+966', flag: '🇸🇦' },
  { code: 'QA', name: 'Qatar', dial: '+974', flag: '🇶🇦' },
  { code: 'KW', name: 'Kuwait', dial: '+965', flag: '🇰🇼' },
  { code: 'OM', name: 'Oman', dial: '+968', flag: '🇴🇲' },
  { code: 'BH', name: 'Bahrain', dial: '+973', flag: '🇧🇭' },
  { code: 'NP', name: 'Nepal', dial: '+977', flag: '🇳🇵' },
  { code: 'BD', name: 'Bangladesh', dial: '+880', flag: '🇧🇩' },
  { code: 'LK', name: 'Sri Lanka', dial: '+94', flag: '🇱🇰' },
  { code: 'PK', name: 'Pakistan', dial: '+92', flag: '🇵🇰' },
];

export const DEFAULT_COUNTRY = COUNTRIES[0];

/** Splits an optional E.164 or raw phone into country + local digits. */
export function splitPhoneWithCountry(raw: string | null | undefined): {
  country: Country;
  digits: string;
} {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return { country: DEFAULT_COUNTRY, digits: '' };

  if (trimmed.startsWith('+')) {
    const sorted = [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length);
    const matched = sorted.find((c) => trimmed.startsWith(c.dial));
    if (matched) {
      return {
        country: matched,
        digits: trimmed.slice(matched.dial.length).replace(/\D/g, ''),
      };
    }
  }

  return {
    country: DEFAULT_COUNTRY,
    digits: trimmed.replace(/\D/g, ''),
  };
}

export function formatE164(country: Country, localInput: string): string {
  const digits = localInput.replace(/\D/g, '');
  if (!digits) return '';
  return `${country.dial}${digits}`;
}

/** India keeps its strict 10-digit rule; other countries use E.164 bounds. */
export function isValidPhoneDigits(country: Country, digits: string): boolean {
  const value = digits.replace(/\D/g, '');
  return country.code === 'IN'
    ? value.length === 10
    : value.length >= 7 && value.length <= 15;
}

/**
 * Renders a real flag image instead of the regional-indicator emoji.
 * Emoji flags (🇮🇳) render as two letters ("IN") or boxes on many Android
 * devices, so we load the flag from flagcdn and only fall back to the
 * emoji if the image fails to load (e.g. offline).
 */
export function CountryFlag({ country }: { country: Country }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <Text style={styles.flagFallback}>{country.flag}</Text>;
  }

  return (
    <Image
      source={{
        uri: `https://flagcdn.com/w80/${country.code.toLowerCase()}.png`,
      }}
      style={styles.flagImage}
      resizeMode="cover"
      onError={() => setFailed(true)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

type Props = {
  value: Country;
  onChange: (c: Country) => void;
};

export function CountryPicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const filtered = COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.dial.includes(query),
  );
  return (
    <>
      <Pressable
        style={styles.trigger}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Country code ${value.name} ${value.dial}`}
      >
        <CountryFlag country={value} />
        <Text style={styles.dial}>{value.dial}</Text>
        <Ionicons
          name="chevron-down"
          size={14}
          color={colors.text.secondary}
        />
      </Pressable>
      <Modal visible={open} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <TextInput
              style={styles.search}
              placeholder="Search country"
              value={query}
              onChangeText={setQuery}
              autoFocus
            />
            <FlatList
              data={filtered}
              keyExtractor={(c) => c.code}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.row}
                  onPress={() => {
                    onChange(item);
                    setOpen(false);
                    setQuery('');
                  }}
                >
                  <CountryFlag country={item} />
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.dial}>{item.dial}</Text>
                </Pressable>
              )}
            />
            <Pressable style={styles.close} onPress={() => setOpen(false)}>
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flagImage: {
    width: 26,
    height: 19,
    borderRadius: 3,
    backgroundColor: colors.border.light,
  },
  flagFallback: { fontSize: 18 },
  dial: { fontSize: fontSize.base, color: colors.text.secondary },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.md,
    maxHeight: '70%',
  },
  search: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  name: { flex: 1, fontSize: fontSize.base, color: colors.text.primary },
  close: { alignItems: 'center', padding: spacing.md },
  closeText: { color: colors.primary[600], fontWeight: '600' },
});
