/**
 * Tiga statistik scan di Profil. `stats` null = belum/gagal dimuat → "-".
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Card } from '../common/Card';
import type { ScanStats } from '../../utils/scanStats';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface ProfileStatsProps {
  stats: ScanStats | null;
}

export const ProfileStats: React.FC<ProfileStatsProps> = ({ stats }) => {
  const items: Array<{ label: string; icon: IconName; value: string }> = [
    { label: 'Total Scan', icon: 'scan-outline', value: stats ? String(stats.total) : '-' },
    {
      label: '7 Hari Terakhir',
      icon: 'calendar-outline',
      value: stats ? String(stats.last7Days) : '-',
    },
    {
      label: 'Streak',
      icon: 'flame-outline',
      value: stats ? `${stats.streak} Hari` : '-',
    },
  ];

  return (
    <View style={styles.row}>
      {items.map((item) => (
        <Card key={item.label} style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name={item.icon} size={20} color={Colors.successText} />
          </View>
          <Text style={styles.value}>{item.value}</Text>
          <Text style={styles.label}>{item.label}</Text>
        </Card>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.sm + 4,
  },
  card: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.text,
    marginTop: Spacing.sm,
  },
  label: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
});
