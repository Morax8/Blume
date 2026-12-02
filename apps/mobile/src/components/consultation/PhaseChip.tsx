/**
 * Label fase sesi booking (Akan datang / Sedang berlangsung / Selesai / Dibatalkan).
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { AppointmentPhase } from '../../types/user';

export const PHASE_LABEL: Record<AppointmentPhase, string> = {
  upcoming: 'Akan datang',
  active: 'Sedang berlangsung',
  finished: 'Selesai',
  cancelled: 'Dibatalkan',
};

const PHASE_COLORS: Record<AppointmentPhase, { bg: string; fg: string }> = {
  upcoming: { bg: Colors.surfaceMuted, fg: Colors.textLink },
  active: { bg: Colors.primaryLight, fg: Colors.successText },
  finished: { bg: Colors.surfaceMuted, fg: Colors.textSecondary },
  cancelled: { bg: Colors.errorLight, fg: Colors.error },
};

export const PhaseChip: React.FC<{ phase: AppointmentPhase }> = ({ phase }) => {
  const colors = PHASE_COLORS[phase];
  return (
    <View style={[styles.chip, { backgroundColor: colors.bg }]}>
      <Text style={[styles.text, { color: colors.fg }]}>{PHASE_LABEL[phase]}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: BorderRadius.pill,
  },
  text: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
  },
});
