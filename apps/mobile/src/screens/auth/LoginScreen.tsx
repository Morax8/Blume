/**
 * Layar login. Setelah sukses, sesi disimpan ke useAuthStore —
 * RootNavigator otomatis berpindah ke Main stack.
 *
 * @format
 */

import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { authService } from '../../services/authService';
import { useAuthStore } from '../../store/useAuthStore';
import { pesanError } from '../../utils/apiError';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { AuthStackParamList } from '../../types/navigation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const login = useAuthStore((state) => state.login);
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    const next: { email?: string; password?: string } = {};
    if (!email.trim()) {
      next.email = 'Email wajib diisi';
    }
    if (password.length < 6) {
      next.password = 'Password minimal 6 karakter';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleLogin = async (): Promise<void> => {
    if (!validate()) {
      return;
    }
    setLoading(true);
    try {
      const { token, user } = await authService.login({
        email: email.trim(),
        password,
      });
      login(token, user);
    } catch (err) {
      Alert.alert('Login Gagal', pesanError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior="padding">
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets>
        {/* Brand di atas latar hijau layar */}
        <View style={[styles.hero, { paddingTop: insets.top + 32 }]}>
          <Text style={styles.brandTitle}>Blume</Text>
          <Text style={styles.brandTagline}>
            Deteksi penyakit kulit lebih awal
          </Text>
        </View>

        {/* Sheet putih berisi form, menumpuk latar hijau */}
        <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.xl }]}>
          <Text style={styles.title}>
            Selamat Datang{' '}
            <Ionicons name="hand-left-outline" size={30} color={Colors.text} />
          </Text>
          <Text style={styles.subtitle}>Masuk untuk melanjutkan ke Blume</Text>

          <Input
            label="Email"
            placeholder="nama@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            error={errors.email}
            onChangeText={setEmail}
          />
          <Input
            label="Password"
            placeholder="••••••••"
            secureTextEntry
            value={password}
            error={errors.password}
            onChangeText={setPassword}
          />

          <Button
            title="Masuk"
            loading={loading}
            onPress={handleLogin}
            style={styles.submitButton}
          />

          <View style={styles.footer}>
            <Text style={styles.footerText}>Belum punya akun? </Text>
            <Pressable onPress={() => navigation.navigate('Register')} hitSlop={8}>
              <Text style={styles.link}>Daftar</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.band,
  },
  scrollContent: {
    flexGrow: 1,
  },
  hero: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl + Spacing.lg,
  },
  brandTitle: {
    fontSize: FontSize.xxl,
    fontFamily: FontFamily.extraBold,
    color: Colors.textOnBand,
  },
  brandTagline: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textOnBand,
    marginTop: Spacing.xs,
  },
  sheet: {
    flexGrow: 1,
    backgroundColor: Colors.canvas,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    marginTop: -BorderRadius.sheet,
    paddingHorizontal: 30,
    paddingTop: 40,
    paddingBottom: Spacing.xl,
  },
  title: {
    fontSize: FontSize.xxl,
    fontFamily: FontFamily.extraBold,
    color: Colors.text,
  },
  subtitle: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    marginTop: Spacing.xs + 2,
    marginBottom: Spacing.xl,
  },
  submitButton: {
    marginTop: Spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.lg,
  },
  footerText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  link: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: Colors.link,
  },
});
