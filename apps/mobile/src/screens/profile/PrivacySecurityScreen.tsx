/**
 * Privasi & Keamanan: ganti password (ChangePasswordForm), hapus riwayat scan, hapus akun.
 *
 * @format
 */

import React, { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { SubScreen } from '../../components/common/SubScreen';
import { ChangePasswordForm } from '../../components/profile/ChangePasswordForm';
import { authService } from '../../services/authService';
import { detectionService } from '../../services/detectionService';
import { useAuthStore } from '../../store/useAuthStore';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { ProfileStackParamList } from '../../types/navigation';

export const PrivacySecurityScreen: React.FC<
  NativeStackScreenProps<ProfileStackParamList, 'PrivacySecurity'>
> = ({ navigation }) => {
  const logout = useAuthStore((state) => state.logout);

  // Hapus riwayat
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyMsg, setHistoryMsg] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Hapus akun
  const [showDelete, setShowDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const runDeleteHistory = async (): Promise<void> => {
    setHistoryBusy(true);
    setHistoryMsg(null);
    setHistoryError(null);
    try {
      await detectionService.deleteAll();
      setHistoryMsg('Riwayat scan dihapus');
    } catch (err) {
      setHistoryError(pesanError(err));
    } finally {
      setHistoryBusy(false);
    }
  };

  const handleDeleteHistory = (): void => {
    Alert.alert(
      'Hapus riwayat scan?',
      'Semua hasil scan beserta fotonya akan dihapus permanen. Akunmu tetap ada.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: runDeleteHistory },
      ],
    );
  };

  const handleDeleteAccount = (): void => {
    Alert.alert(
      'Hapus akun?',
      'Akun, semua hasil scan, foto, dan riwayat chat akan dihapus permanen dan tidak bisa dikembalikan.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Lanjutkan', style: 'destructive', onPress: () => setShowDelete(true) },
      ],
    );
  };

  const handleConfirmDeleteAccount = async (): Promise<void> => {
    if (deletePassword.length === 0) {
      setDeleteError('Password wajib diisi');
      return;
    }
    setDeleteError(null);
    setDeleteBusy(true);
    try {
      await authService.deleteAccount(deletePassword);
      logout();
    } catch (err) {
      setDeleteError(pesanError(err));
      setDeleteBusy(false);
    }
  };

  return (
    <SubScreen title="Privasi & Keamanan" onBack={() => navigation.goBack()}>
      <Card style={styles.card}>
        <Text style={styles.title}>Ganti password</Text>
        <ChangePasswordForm />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.title}>Data saya</Text>
        <Text style={styles.body}>
          Blume menyimpan akunmu (nama, email, telepon, foto profil), foto dan hasil
          scan kulit, serta riwayat chat konsultasi. Data hanya dipakai untuk fitur di
          dalam aplikasi.
        </Text>
        {historyError ? <Text style={styles.error}>{historyError}</Text> : null}
        {historyMsg ? <Text style={styles.success}>{historyMsg}</Text> : null}
        <Button
          title="Hapus riwayat scan"
          variant="outline"
          onPress={handleDeleteHistory}
          loading={historyBusy}
        />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.title}>Hapus akun</Text>
        {showDelete ? (
          <>
            <Text style={styles.body}>Masukkan password untuk menghapus akun permanen.</Text>
            <Input
              testID="delete-password"
              label="Password"
              value={deletePassword}
              onChangeText={setDeletePassword}
              secureTextEntry
            />
            {deleteError ? <Text style={styles.error}>{deleteError}</Text> : null}
            <Button
              title="Hapus akun permanen"
              variant="danger"
              onPress={handleConfirmDeleteAccount}
              loading={deleteBusy}
            />
          </>
        ) : (
          <>
            <Text style={styles.body}>
              Menghapus akun juga menghapus semua scan, foto, dan chat. Tindakan ini
              tidak bisa dibatalkan.
            </Text>
            <Button title="Hapus akun" variant="danger" onPress={handleDeleteAccount} />
          </>
        )}
      </Card>
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  body: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  error: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    marginBottom: Spacing.md,
  },
  success: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.link,
    marginBottom: Spacing.md,
  },
});
