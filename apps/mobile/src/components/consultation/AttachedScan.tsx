/**
 * Ringkasan scan yang dilampirkan ke booking: thumbnail, penyakit, persen.
 *
 * @format
 */

import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatConfidence } from '../../utils/formatters';
import type { DetectionBrief } from '../../types/user';

interface Props {
  scan: DetectionBrief;
  /** Bila ada, kartu bisa ditekan (mis. dokter membuka detail scan). */
  onPress?: () => void;
  testID?: string;
}

export const AttachedScan: React.FC<Props> = ({ scan, onPress, testID }) => (
  <Pressable testID={testID} disabled={!onPress} onPress={onPress} style={styles.row}>
    <Image source={{ uri: scan.imageUrl }} style={styles.thumb} />
    <View style={styles.text}>
      <Text style={styles.label}>Scan terlampir</Text>
      <Text style={styles.name} numberOfLines={1}>
        {scan.diseaseName}
      </Text>
    </View>
    <Text style={styles.percent}>{formatConfidence(scan.confidence)}</Text>
    {onPress ? <Ionicons name="chevron-forward" size={16} color={Colors.textSecondary} /> : null}
  </Pressable>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.border,
  },
  text: {
    flex: 1,
  },
  label: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  name: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  percent: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textLink,
  },
});
