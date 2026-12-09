/**
 * Tombol reusabel dengan varian warna, ukuran, & state loading.
 * Varian mengikuti design system (Figma Blume): primary = pink (CTA utama),
 * secondary = teal (aksi sekunder/disabled), outline = putih border teal gelap,
 * danger = merah lembut (severity moderate).
 *
 * @format
 */

import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger';
type ButtonSize = 'default' | 'large' | 'pill';

interface ButtonProps extends PressableProps {
  /** Teks di dalam tombol. */
  title: string;
  /** Varian visual tombol. Default: 'primary'. */
  variant?: ButtonVariant;
  /** Ukuran tombol. Default: 'default'. */
  size?: ButtonSize;
  /** Saat true, tampilkan spinner & tolak interaksi. */
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Override gaya teks untuk layar khusus (mis. CTA onboarding Figma). */
  textStyle?: StyleProp<TextStyle>;
}

const BG_COLOR: Record<ButtonVariant, string> = {
  primary: Colors.primary,
  secondary: Colors.secondary,
  outline: Colors.card,
  danger: Colors.errorLight,
};

const BG_PRESSED_COLOR: Record<ButtonVariant, string> = {
  primary: Colors.primaryPressed,
  secondary: Colors.secondaryPressed,
  outline: Colors.surfaceMuted,
  danger: Colors.errorLight,
};

const TEXT_COLOR: Record<ButtonVariant, string> = {
  primary: Colors.textOnPrimary,
  secondary: Colors.textOnSecondary,
  outline: Colors.link,
  danger: Colors.error,
};

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  size = 'default',
  loading = false,
  disabled,
  style,
  textStyle,
  ...rest
}) => {
  const isDisabled = disabled === true || loading;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.base,
        size === 'large' && styles.large,
        size === 'pill' && styles.pill,
        { backgroundColor: BG_COLOR[variant] },
        variant === 'outline' && styles.outlineBorder,
        pressed && !isDisabled && { backgroundColor: BG_PRESSED_COLOR[variant] },
        isDisabled && styles.disabled,
        style,
      ]}
      disabled={isDisabled}
      {...rest}>
      {loading ? (
        <ActivityIndicator size="small" color={Colors.textSecondary} />
      ) : (
        <Text
          style={[
            styles.text,
            size === 'large' && styles.textLarge,
            size === 'pill' && styles.textPill,
            {
              color: isDisabled ? Colors.textSecondary : TEXT_COLOR[variant],
            } as TextStyle,
            textStyle,
          ]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.lg,
  },
  large: {
    minHeight: 70,
    height: 70,
    paddingHorizontal: Spacing.xl,
  },
  pill: {
    minHeight: 42,
    height: 42,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 0,
  },
  outlineBorder: {
    borderWidth: 1.5,
    borderColor: Colors.link,
  },
  disabled: {
    backgroundColor: Colors.primaryDisabled,
    borderWidth: 0.5,
    borderColor: Colors.primaryDisabled,
  },
  text: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
  },
  textLarge: {
    fontSize: FontSize.xl,
    fontFamily: FontFamily.extraBold,
  },
  textPill: {
    fontSize: 13,
    fontFamily: FontFamily.semiBold,
  },
});
