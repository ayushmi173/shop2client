import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  resolvePlace,
  searchPlaces,
  type PlaceSuggestion,
} from '../../lib/place-search';
import { colors } from '../../theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../../theme/spacing';

interface AddressAutocompleteFieldProps extends TextInputProps {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  onSelect: (place: PlaceSuggestion) => void;
  accessibilityLabel: string;
}

/** Shared debounced place autocomplete for mobile address fields. */
export function AddressAutocompleteField({
  label,
  value,
  onChangeText,
  onSelect,
  accessibilityLabel,
  style,
  ...inputProps
}: AddressAutocompleteFieldProps) {
  const [focused, setFocused] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [suggestions, setSuggestions] = React.useState<PlaceSuggestion[]>([]);
  const requestId = React.useRef(0);

  React.useEffect(() => {
    const text = value.trim();
    const currentId = ++requestId.current;
    if (!focused || text.length < 3) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(() => {
      void searchPlaces(text)
        .then((results) => {
          if (requestId.current === currentId) setSuggestions(results);
        })
        .catch(() => {
          if (requestId.current === currentId) setSuggestions([]);
        })
        .finally(() => {
          if (requestId.current === currentId) setLoading(false);
        });
    }, 400);

    return () => clearTimeout(timer);
  }, [focused, value]);

  const choose = async (suggestion: PlaceSuggestion) => {
    setFocused(false);
    setSuggestions([]);
    const resolved = await resolvePlace(suggestion);
    onChangeText(resolved?.displayName ?? suggestion.displayName);
    onSelect(resolved ?? suggestion);
  };

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.inputWrap}>
        <TextInput
          {...inputProps}
          accessibilityLabel={accessibilityLabel}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            // Let a suggestion press register before dismissing the list.
            setTimeout(() => setFocused(false), 140);
          }}
          autoComplete="street-address"
          style={[styles.input, style]}
        />
        {loading ? (
          <ActivityIndicator
            size="small"
            color={colors.primary[600]}
            style={styles.trailing}
          />
        ) : null}
      </View>
      {focused &&
      value.trim().length >= 3 &&
      !loading &&
      suggestions.length === 0 ? (
        <Text style={styles.empty}>
          No places found. You can enter the address manually.
        </Text>
      ) : null}
      {focused && suggestions.length > 0 ? (
        <View style={styles.list} accessibilityRole="list">
          {suggestions.map((suggestion) => (
            <Pressable
              key={suggestion.id}
              accessibilityRole="button"
              accessibilityLabel={`Use address ${suggestion.displayName}`}
              onPress={() => void choose(suggestion)}
              style={styles.row}
            >
              <Ionicons
                name="location-outline"
                size={16}
                color={colors.primary[600]}
              />
              <Text style={styles.suggestion} numberOfLines={2}>
                {suggestion.displayName}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  label: {
    marginBottom: spacing.xs,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  inputWrap: { position: 'relative', justifyContent: 'center' },
  input: {
    width: '100%',
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
    color: colors.text.primary,
    fontSize: fontSize.sm,
  },
  trailing: { position: 'absolute', right: spacing.md },
  list: {
    marginTop: spacing.xs,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
  },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  suggestion: {
    flex: 1,
    color: colors.text.primary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  empty: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
  },
});
