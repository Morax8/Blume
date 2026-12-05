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
  children: React.ReactNode;
}

export const SubScreen: React.FC<SubScreenProps> = ({ title, onBack, children }) => {
  const insets = useSafeAreaInsets();

  return (
    <BandScreen level={onBack ? 'sub' : 'root'} title={title} onBack={onBack}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + Spacing.xl },
          ]}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </BandScreen>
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
