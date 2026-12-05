/**
 * Detail booking (sisi pasien): dokter, waktu, fase, dan catatan konsultasi
 * yang sudah dikirim dokter (dengan label bukan resep resmi).
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { PhaseChip } from '../../components/consultation/PhaseChip';
import { appointmentService } from '../../services/appointmentService';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatWibDate, formatWibTime } from '../../utils/wib';
import type { ScheduleStackParamList } from '../../types/navigation';
import type {
  Appointment,
  ConsultationNote,
  NoteFields,
} from '../../types/user';

type Props = NativeStackScreenProps<
  ScheduleStackParamList,
  'AppointmentDetail'
>;

export const NOT_A_PRESCRIPTION =
  'Saran pengobatan ini bukan resep resmi. Konsultasikan sebelum membeli obat keras.';

const SECTIONS: { key: keyof NoteFields; label: string }[] = [
  { key: 'subjective', label: 'Keluhan' },
  { key: 'objective', label: 'Temuan dokter' },
  { key: 'assessment', label: 'Penilaian' },
  { key: 'plan', label: 'Rencana' },
  { key: 'advice', label: 'Saran pengobatan' },
];

export const AppointmentDetailScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const { appointmentId } = route.params;
  const [appt, setAppt] = useState<Appointment | null>(null);
  const [note, setNote] = useState<ConsultationNote | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<void> => {
      try {
        const data = await appointmentService.get(appointmentId);
        if (cancelled) {
          return;
        }
        setAppt(data);
        if (data.hasNote) {
          const n = await appointmentService.getNote(appointmentId);
          if (!cancelled) {
            setNote(n);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(pesanError(err));
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [appointmentId]);

  if (!appt) {
    return (
      <SubScreen title="Detail Konsultasi" onBack={() => navigation.goBack()}>
        {error ? <Text style={styles.error}>{error}</Text> : <LoadingSpinner />}
      </SubScreen>
    );
  }

  return (
    <SubScreen title="Detail Konsultasi" onBack={() => navigation.goBack()}>
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.doctor}>{appt.doctor.name}</Text>
          <PhaseChip phase={appt.phase} />
        </View>
        <Text style={styles.time}>
          {`${formatWibDate(appt.startsAt)}, ${formatWibTime(
            appt.startsAt,
          )}-${formatWibTime(appt.endsAt)} WIB`}
        </Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.title}>Catatan dokter</Text>
        {note ? (
          <>
            {SECTIONS.filter(s => note[s.key]).map(s => (
              <View key={s.key} style={styles.section}>
                <Text style={styles.sectionLabel}>{s.label}</Text>
                <Text style={styles.body}>{note[s.key]}</Text>
              </View>
            ))}
            <View style={styles.warning}>
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color={Colors.warningText}
              />
              <Text style={styles.warningText}>{NOT_A_PRESCRIPTION}</Text>
            </View>
          </>
        ) : (
          <Text style={styles.body}>
            {error ?? 'Dokter belum mengirim catatan.'}
          </Text>
        )}
      </Card>
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  doctor: {
    flex: 1,
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  time: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.textBody,
  },
  title: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  section: {
    marginBottom: Spacing.sm,
  },
  sectionLabel: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: Colors.textSecondary,
  },
  body: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    lineHeight: 20,
  },
  warning: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: 12,
    backgroundColor: Colors.warningBg,
    marginTop: Spacing.xs,
  },
  warningText: {
    flex: 1,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.warningText,
    lineHeight: 20,
  },
  error: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
  },
});
