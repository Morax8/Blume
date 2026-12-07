/**
 * Deretan chip tanggal (hari ini + 6 hari, WIB) untuk memilih hari.
 *
 * @format
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { WibDay } from '../../utils/wib';

interface Props {
  days: WibDay[];
  selectedKey: string;
  onSelect: (key: string) => void;
}

export const DayChips: React.FC<Props> = ({ days, selectedKey, onSelect }) => (
  <View style={styles.row}>
    {days.map((day) => {
      const selected = day.key === selectedKey;
      return (
        <Pressable
          key={day.key}
          onPress={() => onSelect(day.key)}
          accessibilityState={{ selected }}
          style={[styles.chip, selected && styles.chipSelected]}>
          <Text style={[styles.weekday, selected && styles.textSelected]}>{day.weekday}</Text>
          <Text style={[styles.number, selected && styles.textSelected]}>{day.day}</Text>
          <Text style={[styles.month, selected && styles.textSelected]}>{day.month}</Text>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.xs + 2,
  },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  chipSelected: {
    backgroundColor: Colors.selected,
  },
  textSelected: {
    color: Colors.textOnSelected,
  },
  weekday: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  number: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  month: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
});
