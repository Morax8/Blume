/**
 * Bantuan: FAQ accordion dan kontak.
 *
 * @format
 */

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../../components/common/Card';
import { SubScreen } from '../../components/common/SubScreen';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { ProfileStackParamList } from '../../types/navigation';

const FAQ: Array<{ question: string; answer: string }> = [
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
    answer:
      'Buka tab Konsultasi, pilih dokter yang tersedia, lalu mulai chat.',
  },
];

export const HelpScreen: React.FC<
  NativeStackScreenProps<ProfileStackParamList, 'Help'>
> = ({ navigation }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <SubScreen title="Bantuan" onBack={() => navigation.goBack()}>
      <Card style={styles.card}>
        {FAQ.map((item, index) => {
          const open = openIndex === index;
          return (
            <View key={item.question}>
              <Pressable
                style={styles.row}
                onPress={() => setOpenIndex(open ? null : index)}>
                <Text style={styles.question}>{item.question}</Text>
                <Ionicons
                  name={open ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={Colors.textSecondary}
                />
              </Pressable>
              {open ? <Text style={styles.answer}>{item.answer}</Text> : null}
              {index < FAQ.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          );
        })}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.contactTitle}>Masih butuh bantuan?</Text>
        <Text style={styles.answer}>Hubungi kami di support@blume.id</Text>
      </Card>
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  question: {
    flex: 1,
    fontSize: FontSize.md,
    fontFamily: FontFamily.medium,
    color: Colors.text,
    marginRight: Spacing.sm,
  },
  answer: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    lineHeight: 20,
    paddingBottom: Spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.borderDivider,
  },
  contactTitle: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
});
