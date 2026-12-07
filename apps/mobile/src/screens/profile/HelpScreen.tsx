/**
 * Bantuan: FAQ accordion dan kontak.
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../../components/common/Card';
import {
  FaqAccordion,
  type FaqItem,
} from '../../components/common/FaqAccordion';
import { SubScreen } from '../../components/common/SubScreen';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { ProfileStackParamList } from '../../types/navigation';

const FAQ: FaqItem[] = [
  {
    question: 'Bagaimana cara scan kulit?',
    answer:
      'Buka tab Scan, arahkan kamera ke area kulit yang ingin diperiksa dengan cahaya cukup, lalu ambil foto atau pilih dari galeri.',
  },
  {
    question: 'Foto seperti apa yang menghasilkan hasil terbaik?',
    answer:
      'Foto dekat, fokus, tanpa blur, dengan cahaya alami, dan hanya satu area kulit di dalam bingkai.',
  },
  {
    question: 'Apa arti persentase keyakinan?',
    answer:
      'Persentase menunjukkan seberapa yakin model terhadap hasilnya. Angka tinggi bukan jaminan diagnosis yang pasti.',
  },
  {
    question: 'Kapan saya harus ke dokter?',
    answer:
      'Segera periksakan diri jika lesi cepat membesar, berdarah, terasa nyeri, atau tidak membaik. Hasil aplikasi tidak menggantikan pemeriksaan dokter.',
  },
  {
    question: 'Bagaimana cara berkonsultasi dengan dokter?',
    answer: 'Buka tab Konsultasi, pilih dokter yang tersedia, lalu mulai chat.',
  },
];

export const HelpScreen: React.FC<
  NativeStackScreenProps<ProfileStackParamList, 'Help'>
> = ({ navigation }) => (
  <SubScreen title="Bantuan" onBack={() => navigation.goBack()}>
    <FaqAccordion items={FAQ} />

    <Card style={styles.card}>
      <Text style={styles.contactTitle}>Masih butuh bantuan?</Text>
      <Text style={styles.answer}>Hubungi kami di support@blume.id</Text>
    </Card>
  </SubScreen>
);

const styles = StyleSheet.create({
  card: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  answer: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    lineHeight: 20,
  },
  contactTitle: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
});
