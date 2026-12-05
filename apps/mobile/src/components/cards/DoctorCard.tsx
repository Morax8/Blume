/**
 * Kartu dokter (gaya sama dengan carousel Home): avatar bulat, status,
 * nama, spesialisasi, rating, harga, dan tombol Booking.
 *
 * @format
 */

import React from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatRupiah } from '../../utils/formatters';
import type { Doctor } from '../../types/user';

interface DoctorCardProps {
  doctor: Doctor;
  /** Dipanggil saat kartu atau tombol Booking ditekan. */
  onPress?: (doctor: Doctor) => void;
  style?: StyleProp<ViewStyle>;
}

export const DoctorCard: React.FC<DoctorCardProps> = ({ doctor, onPress, style }) => (
  <Card style={[styles.card, style]}>
    <View style={styles.top}>
      {doctor.avatarUrl ? (
        <Image source={{ uri: doctor.avatarUrl }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarPlaceholder]}>
          <Ionicons name="person" size={24} color={Colors.textSecondary} />
        </View>
      )}
      <View style={styles.info}>
        <View style={styles.statusRow}>
          <View
            style={[
              styles.dot,
              { backgroundColor: doctor.isOnline ? Colors.dotOnline : Colors.dotOffline },
            ]}
          />
          <Text style={styles.status}>{doctor.isOnline ? 'Online' : 'Offline'}</Text>
        </View>
        <Text style={styles.name} numberOfLines={1}>
          {doctor.name}
        </Text>
        <Text style={styles.specialization} numberOfLines={1}>
          {doctor.specialization}
        </Text>
      </View>
    </View>

    <View style={styles.meta}>
      {typeof doctor.rating === 'number' ? (
        <View style={styles.ratingRow}>
          <Ionicons name="star" size={14} color={Colors.textSecondary} />
          <Text style={styles.rating}>{doctor.rating.toFixed(1)}</Text>
        </View>
      ) : (
        <View />
      )}
      {typeof doctor.price === 'number' ? (
        <Text style={styles.price}>{formatRupiah(doctor.price)}</Text>
      ) : null}
    </View>

    {onPress ? (
      <Button title="Booking" variant="secondary" onPress={() => onPress(doctor)} />
    ) : null}
  </Card>
);

const styles = StyleSheet.create({
  card: {
    padding: Spacing.md,
    gap: Spacing.sm + 4,
  },
  top: {
    flexDirection: 'row',
    gap: Spacing.sm + 4,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarPlaceholder: {
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  status: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: Colors.textSecondary,
  },
  name: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginTop: 2,
  },
  specialization: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  rating: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  price: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.link,
  },
});
