/**
 * BandScreen + sheet yang bisa di-scroll. Dengan `onBack` menjadi halaman
 * turunan (sub); tanpa `onBack` menjadi tab utama (root).
 *
 * @format
 */

import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BandScreen } from './BandScreen';
import { Spacing } from '../../utils/constants';

interface SubScreenProps {
  title: string;
  /** Tanpa onBack (mis. layar root tab) tombol back tidak ditampilkan. */
  onBack?: () => void;
  /** Elemen di kanan pita (mis. lonceng notifikasi di tab root). */
  right?: React.ReactNode;
  children: React.ReactNode;
}

export const SubScreen: React.FC<SubScreenProps> = ({
  title,
  onBack,
  right,
  children,
}) => {
  const insets = useSafeAreaInsets();

  return (
    // KeyboardAvoidingView membungkus seluruh layar: frame-nya sejajar jendela,
    // jadi tidak perlu offset tinggi pita.
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <BandScreen
        level={onBack ? 'sub' : 'root'}
        title={title}
        onBack={onBack}
        right={right}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + Spacing.xl },
          ]}
        >
          {children}
        </ScrollView>
      </BandScreen>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 30,
    paddingVertical: Spacing.lg,
    flexGrow: 1,
  },
});
