/**
 * Carousel horizontal dokter di Home. Tidak merender apa pun bila kosong.
 *
 * @format
 */

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DoctorCard } from '../cards/DoctorCard';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { Doctor } from '../../types/user';

interface HomeDoctorCarouselProps {
  doctors: Doctor[];
  onBook: (doctor: Doctor) => void;
  onSeeAll: () => void;
}

export const HomeDoctorCarousel: React.FC<HomeDoctorCarouselProps> = ({
  doctors,
  onBook,
  onSeeAll,
}) => {
  if (doctors.length === 0) {
    return null;
  }

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.title}>Konsultasi dengan dokter</Text>
        <Pressable onPress={onSeeAll} hitSlop={8}>
          <Text style={styles.seeAll}>Lihat semua</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}>
        {doctors.map((doctor) => (
          <DoctorCard key={doctor.id} doctor={doctor} onPress={onBook} style={styles.card} />
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm + 4,
  },
  title: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  seeAll: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textLink,
  },
  list: {
    gap: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  card: {
    width: 248,
  },
});
