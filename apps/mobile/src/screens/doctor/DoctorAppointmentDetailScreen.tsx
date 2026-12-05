/**
 * Detail booking (sisi dokter): data pasien, scan, chat, editor catatan konsultasi
 * (draf -> "Kirim ke pasien"), dan riwayat booking pasien ini ke dokter yang sama.
 *
 * @format
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { isAxiosError } from 'axios';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { AttachedScan } from '../../components/consultation/AttachedScan';
import { PhaseChip } from '../../components/consultation/PhaseChip';
import { doctorPortalService } from '../../services/doctorPortalService';
import { pesanError } from '../../utils/apiError';
import { currentPhase } from '../../utils/appointment';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatWibDate, formatWibTime } from '../../utils/wib';
import type { DoctorScheduleStackParamList } from '../../types/navigation';
import type {
  DoctorAppointment,
  NoteFields,
  NoteStatus,
} from '../../types/user';

type Props = NativeStackScreenProps<
  DoctorScheduleStackParamList,
  'DoctorAppointmentDetail'
>;

const EDIT_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

type FieldKey = keyof NoteFields;
const FIELDS: { key: FieldKey; label: string; placeholder: string }[] = [
  {
    key: 'subjective',
    label: 'Keluhan (S)',
    placeholder: 'Keluhan yang disampaikan pasien',
  },
  {
    key: 'objective',
    label: 'Temuan (O)',
    placeholder: 'Temuan dari foto atau scan',
  },
  {
    key: 'assessment',
    label: 'Penilaian (A)',
    placeholder: 'Dugaan diagnosis',
  },
  {
    key: 'plan',
    label: 'Rencana (P)',
    placeholder: 'Langkah perawatan berikutnya',
  },
  {
    key: 'advice',
    label: 'Saran pengobatan',
    placeholder: 'Obat bebas atau perawatan yang disarankan',
  },
];

const EMPTY: Record<FieldKey, string> = {
  subjective: '',
  objective: '',
  assessment: '',
  plan: '',
  advice: '',
};

const NOTE_LABEL: Record<NoteStatus, string> = {
  none: 'Belum ada catatan',
  draft: 'Catatan draf',
  published: 'Catatan terkirim',
};

function windowError(
  appt: DoctorAppointment,
  serverNowMs: number,
): string | null {
  if (appt.status === 'cancelled') {
    return 'Booking dibatalkan';
  }
  if (serverNowMs < Date.parse(appt.startsAt)) {
    return 'Catatan bisa ditulis sejak sesi dimulai';
  }
  if (serverNowMs > Date.parse(appt.endsAt) + EDIT_DAYS_MS) {
    return 'Batas edit catatan 7 hari setelah sesi';
  }
  return null;
}

export const DoctorAppointmentDetailScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const { appointmentId } = route.params;
  const [appt, setAppt] = useState<DoctorAppointment | null>(null);
  const [history, setHistory] = useState<DoctorAppointment[]>([]);
  const [fields, setFields] = useState<Record<FieldKey, string>>(EMPTY);
  const [published, setPublished] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null);
  const loadedAt = useRef(Date.now());

  const load = useCallback(async (): Promise<void> => {
    setLoadError(null);
    try {
      const data = await doctorPortalService.getAppointment(appointmentId);
      loadedAt.current = Date.now();
      setAppt(data);
      try {
        const note = await doctorPortalService.getNote(appointmentId);
        setFields({
          subjective: note.subjective ?? '',
          objective: note.objective ?? '',
          assessment: note.assessment ?? '',
          plan: note.plan ?? '',
          advice: note.advice ?? '',
        });
        setPublished(note.status === 'published');
      } catch (err) {
        if (!(isAxiosError(err) && err.response?.status === 404)) {
          setError(pesanError(err));
        }
      }
      doctorPortalService
        .getHistory(appointmentId)
        .then(setHistory)
        .catch(() => setHistory([]));
    } catch (err) {
      setLoadError(pesanError(err));
    }
  }, [appointmentId]);

  useEffect(() => {
    load();
  }, [load]);

  const setField = (key: FieldKey, value: string): void => {
    setInfo(null);
    setFields(current => ({ ...current, [key]: value }));
  };

  const save = async (alsoPublish: boolean): Promise<void> => {
    setError(null);
    setInfo(null);
    setBusy(alsoPublish ? 'publish' : 'save');
    try {
      await doctorPortalService.saveNote(appointmentId, fields);
      if (alsoPublish) {
        await doctorPortalService.publishNote(appointmentId);
        setPublished(true);
        setInfo('Catatan dikirim ke pasien');
      } else {
        setInfo(
          published
            ? 'Perubahan tersimpan dan langsung terlihat pasien'
            : 'Draf tersimpan',
        );
      }
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setBusy(null);
    }
  };

  if (!appt) {
    return (
      <SubScreen title="Detail Booking" onBack={() => navigation.goBack()}>
        {loadError ? (
          <Text style={styles.error}>{loadError}</Text>
        ) : (
          <LoadingSpinner />
        )}
      </SubScreen>
    );
  }

  const nowMs = Date.now();
  const phase = currentPhase(appt, loadedAt.current, nowMs);
  const serverNowMs = Date.parse(appt.serverNow) + (nowMs - loadedAt.current);
  const locked = windowError(appt, serverNowMs);
  const empty = Object.values(fields).every(v => v.trim() === '');

  const openChat = (): void =>
    navigation.navigate('DoctorChatRoom', {
      appointmentId,
      patientName: appt.patient.name,
    });

  return (
    <SubScreen title="Detail Booking" onBack={() => navigation.goBack()}>
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.patient}>{appt.patient.name}</Text>
          <PhaseChip phase={phase} />
        </View>
        <Text style={styles.time}>
          {`${formatWibDate(appt.startsAt)}, ${formatWibTime(
            appt.startsAt,
          )}-${formatWibTime(appt.endsAt)} WIB`}
        </Text>
        {appt.note ? <Text style={styles.body}>{appt.note}</Text> : null}
        {appt.detection ? (
          <AttachedScan
            testID="detail-scan"
            scan={appt.detection}
            onPress={() =>
              navigation.navigate('DoctorScanDetail', { appointmentId })
            }
          />
        ) : null}
        {phase === 'active' ? (
          <Button title="Masuk Chat" onPress={openChat} />
        ) : null}
        {phase === 'finished' ? (
          <Button
            title="Lihat Riwayat Chat"
            variant="outline"
            onPress={openChat}
          />
        ) : null}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.title}>Catatan konsultasi</Text>
        <Text style={[styles.status, published && styles.statusPublished]}>
          {published ? 'Terkirim ke pasien' : 'Draf — belum terlihat pasien'}
        </Text>
        {locked ? <Text style={styles.body}>{locked}</Text> : null}
        {FIELDS.map(f => (
          <Input
            key={f.key}
            testID={`note-${f.key}`}
            label={f.label}
            value={fields[f.key]}
            onChangeText={v => setField(f.key, v)}
            placeholder={f.placeholder}
            editable={!locked}
            multiline
            maxLength={2000}
            style={styles.multiline}
          />
        ))}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {info ? <Text style={styles.info}>{info}</Text> : null}
        {published ? (
          <Button
            title="Simpan perubahan"
            onPress={() => save(false)}
            loading={busy === 'save'}
            disabled={locked !== null || busy !== null}
          />
        ) : (
          <View style={styles.actions}>
            <Button
              title="Simpan draf"
              variant="outline"
              onPress={() => save(false)}
              loading={busy === 'save'}
              disabled={locked !== null || busy !== null}
            />
            <Button
              title="Kirim ke pasien"
              onPress={() => save(true)}
              loading={busy === 'publish'}
              disabled={locked !== null || busy !== null || empty}
            />
          </View>
        )}
      </Card>

      {history.length > 0 ? (
        <>
          <Text style={styles.section}>Riwayat dengan pasien ini</Text>
          {history.map(item => (
            <Pressable
              key={item.id}
              testID={`history-${item.id}`}
              accessibilityRole="button"
              onPress={() =>
                navigation.push('DoctorAppointmentDetail', {
                  appointmentId: item.id,
                })
              }
            >
              <Card style={styles.historyRow}>
                <View style={styles.historyText}>
                  <Text style={styles.historyDate}>
                    {`${formatWibDate(item.startsAt)}, ${formatWibTime(
                      item.startsAt,
                    )} WIB`}
                  </Text>
                  <Text style={styles.historyMeta}>
                    {NOTE_LABEL[item.noteStatus ?? 'none']}
                    {item.detection ? ' · ada scan' : ''}
                  </Text>
                </View>
                <PhaseChip phase={item.phase} />
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={Colors.textSecondary}
                />
              </Card>
            </Pressable>
          ))}
        </>
      ) : null}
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
  patient: {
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
  },
  status: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  statusPublished: {
    color: Colors.link,
  },
  body: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    marginBottom: Spacing.sm,
  },
  multiline: {
    height: undefined,
    minHeight: 80,
    borderRadius: 16,
    paddingVertical: Spacing.sm,
    fontSize: FontSize.md,
    textAlignVertical: 'top',
  },
  actions: {
    gap: Spacing.sm,
  },
  error: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    marginBottom: Spacing.sm,
  },
  info: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.link,
    marginBottom: Spacing.sm,
  },
  section: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  historyText: {
    flex: 1,
  },
  historyDate: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  historyMeta: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
});
