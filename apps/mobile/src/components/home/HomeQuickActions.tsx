/**
 * Empat aksi cepat di Home (grid 2x2): Konsultasi, Jadwal Saya, Riwayat, Faskes Terdekat.
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Card } from '../common/Card';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';

interface HomeQuickActionsProps {
  onConsult: () => void;
  onSchedule: () => void;
  onHistory: () => void;
  onFacilities: () => void;
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const HomeQuickActions: React.FC<HomeQuickActionsProps> = ({
  onConsult,
  onSchedule,
  onHistory,
  onFacilities,
}) => {
  const items: Array<{ label: string; icon: IconName; onPress: () => void }> = [
    {
      label: 'Konsultasi',
      icon: 'chatbubble-ellipses-outline',
      onPress: onConsult,
    },
    { label: 'Jadwal Saya', icon: 'calendar-outline', onPress: onSchedule },
    { label: 'Riwayat', icon: 'time-outline', onPress: onHistory },
    {
      label: 'Faskes Terdekat',
      icon: 'location-outline',
      onPress: onFacilities,
    },
  ];
  const rows = [items.slice(0, 2), items.slice(2, 4)];

  return (
    <View style={styles.grid}>
      {rows.map(row => (
        <View key={row[0].label} style={styles.row}>
          {row.map(item => (
            <Card key={item.label} onPress={item.onPress} style={styles.card}>
              <View style={styles.iconWrap}>
                <Ionicons name={item.icon} size={22} color={Colors.link} />
              </View>
              <Text style={styles.label}>{item.label}</Text>
            </Card>
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: {
    gap: Spacing.sm + 4,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.sm + 4,
  },
  card: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginTop: Spacing.sm,
  },
});
