/**
 * Kerangka sub-screen Profil: latar hijau, Header dengan tombol back,
 * dan sheet putih yang bisa di-scroll berisi konten.
 *
 * @format
 */

import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from './Header';
import { BorderRadius, Colors, Spacing } from '../../utils/constants';

interface SubScreenProps {
  title: string;
  /** Tanpa onBack (mis. layar root tab) tombol back tidak ditampilkan. */
  onBack?: () => void;
  children: React.ReactNode;
}

export const SubScreen: React.FC<SubScreenProps> = ({ title, onBack, children }) => {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={title} showBack={onBack !== undefined} onBack={onBack} variant="hero" />
      <View style={styles.sheet}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + Spacing.xl },
          ]}>
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  sheet: {
    flex: 1,
    marginTop: Spacing.md,
    backgroundColor: Colors.sheet,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    overflow: 'hidden',
  },
  content: {
    paddingHorizontal: 30,
    paddingVertical: Spacing.lg,
    flexGrow: 1,
  },
});
