/**
 * Kerangka layar Blume: pita sage + header + sheet off-white melengkung.
 *
 * - `root`: tab utama. Judul besar rata kiri, pita tinggi, tanpa back.
 * - `sub`: halaman turunan. Tombol back, judul tengah, pita pendek.
 *
 * Scroll diatur oleh layar (children), bukan oleh komponen ini.
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from './Header';
import { BorderRadius, Colors, FontFamily, Spacing } from '../../utils/constants';

export type BandLevel = 'root' | 'sub';

export interface BandScreenProps {
  level: BandLevel;
  title: React.ReactNode;
  /** Hanya dipakai level sub. */
  onBack?: () => void;
  right?: React.ReactNode;
  /** Baris di bawah judul (mis. chip). */
  below?: React.ReactNode;
  sheetStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** Jarak minimum dari atas layar ke sheet pada level root. */
const ROOT_SHEET_TOP = 136;
/** Tinggi area judul root di bawah safe-area. */
const ROOT_TITLE_AREA = 92;

export const BandScreen: React.FC<BandScreenProps> = ({
  level,
  title,
  onBack,
  right,
  below,
  sheetStyle,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const isRoot = level === 'root';

  return (
    <View style={styles.container}>
      {isRoot ? (
        <View
          style={[
            styles.rootHeader,
            {
              paddingTop: insets.top,
              height: Math.max(ROOT_SHEET_TOP, insets.top + ROOT_TITLE_AREA),
            },
          ]}>
          <View style={styles.rootRow}>
            <View style={styles.rootTitle}>
              {typeof title === 'string' ? (
                <Text style={styles.rootTitleText} numberOfLines={1}>
                  {title}
                </Text>
              ) : (
                title
              )}
            </View>
            {right}
          </View>
          {below}
        </View>
      ) : (
        <>
          <Header
            title={title}
            showBack={onBack !== undefined}
            onBack={onBack}
            right={right}
            variant="hero"
          />
          {below ? <View style={styles.subBelow}>{below}</View> : null}
        </>
      )}
      <View style={[styles.sheet, !isRoot && styles.sheetSub, sheetStyle]}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.band,
  },
  rootHeader: {
    paddingHorizontal: 30,
    justifyContent: 'center',
  },
  rootRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rootTitle: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  rootTitleText: {
    fontSize: 24,
    fontFamily: FontFamily.semiBold,
    letterSpacing: -0.5,
    color: Colors.textOnBand,
  },
  subBelow: {
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  sheet: {
    flex: 1,
    backgroundColor: Colors.canvas,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    overflow: 'hidden',
  },
  sheetSub: {
    marginTop: Spacing.md,
  },
});
