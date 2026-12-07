/**
 * Header reusabel dengan safe-area aware, tombol back opsional,
 * dan slot `right` untuk aksi kustom.
 * Varian 'hero' = latar hijau design system dengan teks dark teal.
 *
 * @format
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';

interface HeaderProps {
  /** String atau elemen (dibungkus gaya judul bila string). */
  title: React.ReactNode;
  /** Tampilkan tombol back di kiri. */
  showBack?: boolean;
  /** Handler tombol back (wajib jika showBack). */
  onBack?: () => void;
  /** Node kustom di sisi kanan header. */
  right?: React.ReactNode;
  /** 'hero' = latar hijau (heroBackground); default = putih. */
  variant?: 'default' | 'hero';
}

export const Header: React.FC<HeaderProps> = ({
  title,
  showBack = false,
  onBack,
  right,
  variant = 'default',
}) => {
  const insets = useSafeAreaInsets();
  const isHero = variant === 'hero';

  return (
    <View
      style={[
        styles.container,
        isHero && styles.containerHero,
        { paddingTop: insets.top + Spacing.sm },
      ]}>
      <View style={styles.side}>
        {showBack ? (
          <Pressable
            testID="header-back"
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={onBack}
            hitSlop={12}
            style={styles.backButton}>
            <Ionicons
              name="chevron-back"
              size={24}
              color={isHero ? Colors.textOnBand : Colors.text}
            />
          </Pressable>
        ) : null}
      </View>

      {typeof title === 'string' ? (
        <Text style={[styles.title, isHero && styles.titleHero]} numberOfLines={1}>
          {title}
        </Text>
      ) : (
        <View style={styles.titleNode}>{title}</View>
      )}

      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.band,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  containerHero: {
    backgroundColor: Colors.band,
    borderBottomWidth: 0,
  },
  side: {
    minWidth: 45,
    flexDirection: 'row',
    alignItems: 'center',
  },
  right: {
    justifyContent: 'flex-end',
  },
  backButton: {
    width: 45,
    height: 45,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: FontSize.xl,
    fontFamily: FontFamily.semiBold,
    letterSpacing: -0.5,
    color: Colors.text,
  },
  titleNode: {
    flex: 1,
    alignItems: 'center',
  },
  titleHero: {
    color: Colors.textOnBand,
  },
});
