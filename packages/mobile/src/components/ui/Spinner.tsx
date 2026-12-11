import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  Text,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import { colors } from '../../theme/colors';
import { spacing, fontSize } from '../../theme/spacing';

type SpinnerSize = 'sm' | 'md' | 'lg';

interface SpinnerProps {
  /** Size of the spinner */
  size?: SpinnerSize;
  /** Color of the spinner */
  color?: string;
  /** Optional text shown below the spinner */
  text?: string;
  /** Text style overrides */
  textStyle?: StyleProp<TextStyle>;
  /** Container style overrides */
  containerStyle?: StyleProp<ViewStyle>;
  /** When true, renders a full-screen overlay (semi-transparent backdrop) */
  overlay?: boolean;
  /** Whether the overlay should block interaction (absolutely positioned, full size) */
  fullScreen?: boolean;
}

const SIZE_CONFIG: Record<
  SpinnerSize,
  { size: 'small' | 'large'; style: ViewStyle }
> = {
  sm: { size: 'small', style: { width: 24, height: 24 } },
  md: { size: 'large', style: { width: 36, height: 36 } },
  lg: { size: 'large', style: { width: 48, height: 48 } },
};

export function Spinner({
  size = 'md',
  color = colors.primary[600],
  text,
  textStyle,
  containerStyle,
  overlay = false,
  fullScreen = false,
}: SpinnerProps) {
  const { size: aiSize, style: aiStyle } = SIZE_CONFIG[size];

  const baseContainer: ViewStyle = {
    alignItems: 'center',
    justifyContent: 'center',
  };

  const overlayContainer: ViewStyle = {
    ...baseContainer,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    zIndex: 1000,
  };

  const pageContainer: ViewStyle = {
    ...baseContainer,
    flex: 1,
    backgroundColor: colors.background.primary,
  };

  const container = overlay
    ? overlayContainer
    : fullScreen
    ? pageContainer
    : baseContainer;

  return (
    <View style={[container, containerStyle]}>
      <ActivityIndicator style={aiStyle} size={aiSize} color={color} />
      {text && (
        <Text
          style={[
            styles.loadingText,
            { color: colors.text.secondary },
            textStyle,
          ]}
        >
          {text}
        </Text>
      )}
    </View>
  );
}

/**
 * Full-screen centered loader. Use when an entire page is still fetching its
 * initial data so the user never sees a blank or partially-empty screen.
 */
export function PageLoader({
  text = 'Loading...',
  color,
  containerStyle,
  textStyle,
}: {
  text?: string;
  color?: string;
  containerStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  return (
    <Spinner
      size="lg"
      color={color}
      text={text}
      textStyle={textStyle}
      containerStyle={containerStyle}
      fullScreen
    />
  );
}

/**
 * Full-screen semi-transparent overlay with a spinner. Use while a mutation
 * (submit, save, etc.) is in progress so the screen stays visible but blocked.
 */
export function LoadingOverlay({
  text = 'Please wait…',
  color,
  containerStyle,
  textStyle,
}: {
  text?: string;
  color?: string;
  containerStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  return (
    <Spinner
      size="md"
      color={color}
      text={text}
      textStyle={textStyle}
      containerStyle={containerStyle}
      overlay
    />
  );
}

const styles = StyleSheet.create({
  loadingText: {
    marginTop: spacing.sm,
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
});
