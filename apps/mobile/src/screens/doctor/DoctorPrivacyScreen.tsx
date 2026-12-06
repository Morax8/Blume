/**
 * Privasi & Keamanan dokter: ganti password dan aturan data pasien.
 * Akun dokter tidak bisa dihapus dari app (dikelola admin).
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../../components/common/Card';
import { SubScreen } from '../../components/common/SubScreen';
import { ChangePasswordForm } from '../../components/profile/ChangePasswordForm';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { DoctorProfileStackParamList } from '../../types/navigation';

export const DoctorPrivacyScreen: React.FC<
  NativeStackScreenProps<DoctorProfileStackParamList, 'DoctorPrivacy'>
> = ({ navigation }) => (
  <SubScreen title="Privasi & Keamanan" onBack={() => navigation.goBack()}>
    <Card style={styles.card}>
      <Text style={styles.title}>Ganti password</Text>
      <ChangePasswordForm />
    </Card>

    <Card style={styles.card}>
      <Text style={styles.title}>Data pasien</Text>
      <Text style={styles.body}>
        Chat dan catatan konsultasi bersifat rahasia. Data ini hanya dipakai
        untuk konsultasi di dalam Blume dan tidak boleh dibagikan ke luar
        aplikasi tanpa izin pasien.
      </Text>
    </Card>

    <Card style={styles.card}>
      <Text style={styles.title}>Akun dokter</Text>
      <Text style={styles.body}>
        Akun dokter tidak bisa dihapus dari aplikasi karena terhubung dengan
        jadwal dan riwayat pasien. Untuk menonaktifkan atau menghapus akun,
        hubungi admin Blume.
      </Text>
    </Card>
  </SubScreen>
);

const styles = StyleSheet.create({
  card: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  body: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    lineHeight: 20,
  },
});
