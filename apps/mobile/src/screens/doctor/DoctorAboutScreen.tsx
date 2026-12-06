/**
 * Tentang Blume untuk dokter: versi, peran hasil scan AI, dan kredit.
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../../components/common/Card';
import { SubScreen } from '../../components/common/SubScreen';
import {
  APP_VERSION,
  Colors,
  FontFamily,
  FontSize,
  Spacing,
} from '../../utils/constants';
import type { DoctorProfileStackParamList } from '../../types/navigation';

export const DoctorAboutScreen: React.FC<
  NativeStackScreenProps<DoctorProfileStackParamList, 'DoctorAbout'>
> = ({ navigation }) => (
  <SubScreen title="Tentang Blume" onBack={() => navigation.goBack()}>
    <View style={styles.brand}>
      <Text style={styles.brandName}>Blume</Text>
      <Text style={styles.version}>Versi {APP_VERSION}</Text>
      <Text style={styles.tagline}>
        Skrining awal penyakit kulit dengan kecerdasan buatan.
      </Text>
    </View>

    <Card style={styles.card}>
      <Text style={styles.cardTitle}>Untuk dokter</Text>
      <Text style={styles.body}>
        Pasien memakai Blume untuk memindai kulit dan berkonsultasi denganmu.
        Hasil scan yang dilampirkan ke booking adalah gambaran awal dari model
        AI, sebagai bahan pertimbangan.
      </Text>
    </Card>

    <Card style={styles.card}>
      <View style={styles.disclaimerHeader}>
        <Ionicons
          name="information-circle-outline"
          size={18}
          color={Colors.textSecondary}
        />
        <Text style={styles.cardTitle}>Bukan diagnosis medis</Text>
      </View>
      <Text style={styles.body}>
        Hasil scan dihasilkan model AI dan hanya untuk skrining awal. Diagnosis
        dan keputusan klinis tetap berada pada penilaian dokter.
      </Text>
    </Card>

    <Text style={styles.credit}>
      Proyek akademik, mata kuliah MCP & Deep Learning.
    </Text>
  </SubScreen>
);

const styles = StyleSheet.create({
  brand: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  brandName: {
    fontSize: FontSize.xxl,
    fontFamily: FontFamily.extraBold,
    color: Colors.text,
  },
  version: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  tagline: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  card: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  cardTitle: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  disclaimerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  body: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    lineHeight: 20,
  },
  credit: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
});
