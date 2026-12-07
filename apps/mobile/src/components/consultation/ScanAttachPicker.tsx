/**
 * Pilih satu hasil scan untuk dilampirkan ke booking (opsional).
 * Tap item yang sudah terpilih lagi = hapus pilihan.
 *
 * @format
 */

import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatConfidence, formatDateNumeric } from '../../utils/formatters';
import type { DetectionHistoryItem } from '../../types/detection';

interface Props {
  items: DetectionHistoryItem[];
  selectedId: string | null;
  onChange: (id: string | null) => void;
}

export const ScanAttachPicker: React.FC<Props> = ({ items, selectedId, onChange }) => {
  if (items.length === 0) {
    return <Text style={styles.empty}>Belum ada hasil scan</Text>;
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map((item) => {
        const selected = item.id === selectedId;
        return (
          <Pressable
            key={item.id}
            testID={`scan-option-${item.id}`}
            accessibilityState={{ selected }}
            onPress={() => onChange(selected ? null : item.id)}
            style={[styles.option, selected && styles.optionSelected]}>
            <Image source={{ uri: item.imageUrl }} style={styles.thumb} />
            <Text style={[styles.name, selected && styles.textSelected]} numberOfLines={1}>
              {item.diseaseName}
            </Text>
            <Text style={[styles.meta, selected && styles.textSelected]}>
              {formatConfidence(item.confidence)} · {formatDateNumeric(item.scannedAt)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: {
    gap: Spacing.sm,
  },
  option: {
    width: 128,
    padding: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionSelected: {
    backgroundColor: Colors.selected,
    borderColor: Colors.selected,
  },
  thumb: {
    width: '100%',
    height: 72,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.border,
    marginBottom: Spacing.xs,
  },
  name: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  meta: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  textSelected: {
    color: Colors.textOnSelected,
  },
  empty: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
});
