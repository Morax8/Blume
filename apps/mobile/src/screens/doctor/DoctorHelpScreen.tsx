/**
 * Bantuan dokter: FAQ seputar jadwal, chat, dan catatan konsultasi.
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
import type { DoctorProfileStackParamList } from '../../types/navigation';

const FAQ: FaqItem[] = [
  {
    question: 'Bagaimana mengatur jam praktik?',
    answer:
      'Buka tab Jadwal lalu ketuk kartu Jam praktik. Pilih hari aktif, atur jam buka dan tutup, dan tambahkan tanggal tutup untuk libur atau cuti.',
  },
  {
    question: 'Kapan saya bisa membalas chat pasien?',
    answer:
      'Chat hanya terbuka selama sesi konsultasi berlangsung. Di luar jam sesi kolom ketik terkunci, tetapi riwayat percakapan tetap bisa dibaca.',
  },
  {
    question: 'Bagaimana menulis dan mengirim catatan konsultasi?',
    answer:
      'Buka detail booking di tab Jadwal, isi catatan, lalu simpan sebagai draf atau kirim ke pasien. Catatan bisa diubah dan dikirim sampai 7 hari setelah sesi dimulai.',
  },
  {
    question: 'Apa arti status Online?',
    answer:
      'Saklar Online di Profil menentukan apakah kamu terlihat di daftar dokter bagi pasien. Booking yang sudah ada tidak terpengaruh.',
  },
  {
    question: 'Ke mana percakapan lama pergi?',
    answer:
      'Percakapan yang sepi lebih dari 7 hari dipindah ke Arsip di bagian bawah daftar Chat. Tidak ada yang dihapus, dan percakapan kembali ke atas saat ada pesan atau sesi baru.',
  },
];

export const DoctorHelpScreen: React.FC<
  NativeStackScreenProps<DoctorProfileStackParamList, 'DoctorHelp'>
> = ({ navigation }) => (
  <SubScreen title="Bantuan" onBack={() => navigation.goBack()}>
    <FaqAccordion items={FAQ} />

    <Card style={styles.card}>
      <Text style={styles.contactTitle}>Masih butuh bantuan?</Text>
      <Text style={styles.body}>Hubungi kami di support@blume.id</Text>
    </Card>
  </SubScreen>
);

const styles = StyleSheet.create({
  card: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  body: {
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
