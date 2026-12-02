/**
 * Tiga aksi cepat di Home: Konsultasi, Riwayat, FAQ.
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
  onHistory: () => void;
  onFaq: () => void;
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const HomeQuickActions: React.FC<HomeQuickActionsProps> = ({
  onConsult,
  onHistory,
  onFaq,
}) => {
  const items: Array<{ label: string; icon: IconName; onPress: () => void }> = [
    { label: 'Konsultasi', icon: 'chatbubble-ellipses-outline', onPress: onConsult },
    { label: 'Riwayat', icon: 'time-outline', onPress: onHistory },
    { label: 'FAQ', icon: 'help-circle-outline', onPress: onFaq },
  ];

  return (
    <View style={styles.row}>
      {items.map((item) => (
        <Card key={item.label} onPress={item.onPress} style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name={item.icon} size={22} color={Colors.textLink} />
          </View>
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
    paddingHorizontal: Spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.accentLight,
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
