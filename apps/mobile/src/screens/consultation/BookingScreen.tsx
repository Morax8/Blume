/**
 * Booking konsultasi: pilih tanggal (7 hari), slot 30 menit, catatan, lalu
 * konfirmasi. Chat dengan dokter baru terbuka pada jam booking.
 *
 * @format
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { ScanAttachPicker } from '../../components/consultation/ScanAttachPicker';
import { appointmentService } from '../../services/appointmentService';
import { detectionService } from '../../services/detectionService';
import { doctorService } from '../../services/doctorService';
import { pesanError } from '../../utils/apiError';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatRupiah } from '../../utils/formatters';
import { formatWibDate, formatWibTime, nextSevenDays } from '../../utils/wib';
import type { ConsultationStackParamList, MainTabParamList } from '../../types/navigation';
import type { Slot } from '../../types/user';
import type { DetectionHistoryItem } from '../../types/detection';

type Props = CompositeScreenProps<
  NativeStackScreenProps<ConsultationStackParamList, 'Booking'>,
  BottomTabScreenProps<MainTabParamList>
>;

const NOTE_MAX = 500;

export const BookingScreen: React.FC<Props> = ({ navigation, route }) => {
  const { doctorId, doctorName, detectionId: initialDetectionId } = route.params;
  const days = useMemo(() => nextSevenDays(new Date()), []);

  const [dayKey, setDayKey] = useState(days[0].key);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [note, setNote] = useState('');
  const [price, setPrice] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [scans, setScans] = useState<DetectionHistoryItem[]>([]);
  const [detectionId, setDetectionId] = useState<string | null>(initialDetectionId ?? null);

  // Riwayat scan untuk dilampirkan; gagal dimuat -> daftar kosong.
  useEffect(() => {
    let cancelled = false;
    detectionService
      .getHistory()
      .then((items) => {
        if (!cancelled) {
          setScans(items);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Harga hanya pelengkap: gagal dimuat -> tidak ditampilkan.
  useEffect(() => {
    let cancelled = false;
    doctorService
      .getDoctorById(doctorId)
      .then((doctor) => {
        if (!cancelled && typeof doctor.price === 'number') {
          setPrice(doctor.price);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [doctorId]);

  useEffect(() => {
    let cancelled = false;
    setSlotsLoading(true);
    setSlotsError(null);
    appointmentService
      .getSlots(doctorId, dayKey)
      .then((data) => {
        if (!cancelled) {
          setSlots(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSlots([]);
          setSlotsError(`Gagal memuat jadwal. ${pesanError(err)}`);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSlotsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, dayKey, reloadToken]);

  const pickDay = (key: string): void => {
    setDayKey(key);
    setSelected(null);
    setSubmitError(null);
  };

  const pickSlot = (slot: Slot): void => {
    setSelected(slot);
    setSubmitError(null);
  };

  const handleConfirm = async (): Promise<void> => {
    if (!selected || submitting) {
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await appointmentService.create({
        doctorId,
        startsAt: selected.startsAt,
        note: note.trim() || undefined,
        detectionId: detectionId ?? undefined,
      });
      // Kembalikan tab Konsultasi ke daftar dokter, lalu buka tab Jadwal.
      navigation.popToTop();
      navigation.navigate('ScheduleTab', { screen: 'MyAppointments' });
    } catch (err) {
      setSubmitError(pesanError(err));
      // Slot bisa saja baru diambil orang lain: kosongkan pilihan dan muat ulang.
      setSelected(null);
      setReloadToken((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SubScreen title="Booking Konsultasi" onBack={() => navigation.goBack()}>
      <Text style={styles.doctorName}>{doctorName}</Text>

      <Text style={styles.sectionTitle}>Pilih tanggal</Text>
      <View style={styles.dayRow}>
        {days.map((day) => (
          <Pressable
            key={day.key}
            onPress={() => pickDay(day.key)}
            style={[styles.dayChip, day.key === dayKey && styles.chipSelected]}>
            <Text style={[styles.dayWeekday, day.key === dayKey && styles.chipTextSelected]}>
              {day.weekday}
            </Text>
            <Text style={[styles.dayNumber, day.key === dayKey && styles.chipTextSelected]}>
              {day.day}
            </Text>
            <Text style={[styles.dayMonth, day.key === dayKey && styles.chipTextSelected]}>
              {day.month}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Pilih jam (WIB)</Text>
      {slotsLoading ? <LoadingSpinner /> : null}
      {!slotsLoading && slotsError ? <Text style={styles.errorText}>{slotsError}</Text> : null}
      {!slotsLoading && !slotsError ? (
        <View style={styles.slotGrid}>
          {slots.map((slot) => {
            const isSelected = selected?.startsAt === slot.startsAt;
            return (
              <Pressable
                key={slot.startsAt}
                disabled={!slot.available}
                onPress={() => pickSlot(slot)}
                style={[
                  styles.slotChip,
                  isSelected && styles.chipSelected,
                  !slot.available && styles.slotDisabled,
                ]}>
                <Text
                  style={[
                    styles.slotText,
                    isSelected && styles.chipTextSelected,
                    !slot.available && styles.slotTextDisabled,
                  ]}>
                  {formatWibTime(slot.startsAt)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Lampirkan hasil scan (opsional)</Text>
      <ScanAttachPicker items={scans} selectedId={detectionId} onChange={setDetectionId} />

      <Text style={styles.sectionTitle}>Keluhan (opsional)</Text>
      <TextInput
        testID="booking-note"
        style={styles.noteInput}
        placeholder="Ceritakan singkat keluhan kulitmu"
        placeholderTextColor={Colors.textPlaceholder}
        value={note}
        onChangeText={setNote}
        maxLength={NOTE_MAX}
        multiline
      />

      <Card style={styles.summary}>
        <Text style={styles.summaryTitle}>Ringkasan</Text>
        <Text style={styles.summaryLine}>{doctorName}</Text>
        <Text style={styles.summaryLine}>
          {selected
            ? `${formatWibDate(selected.startsAt)}, ${formatWibTime(selected.startsAt)}-${formatWibTime(
                new Date(new Date(selected.startsAt).getTime() + 30 * 60 * 1000).toISOString(),
              )} WIB`
            : 'Belum memilih jam'}
        </Text>
        {price !== null ? <Text style={styles.summaryPrice}>{formatRupiah(price)}</Text> : null}
        <Text style={styles.summaryHint}>
          Chat dibuka tepat pada jam booking selama 30 menit.
        </Text>
      </Card>

      {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}

      <Button
        title="Konfirmasi Booking"
        onPress={handleConfirm}
        disabled={!selected || submitting}
        loading={submitting}
      />
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  doctorName: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  dayRow: {
    flexDirection: 'row',
    gap: Spacing.xs + 2,
  },
  dayChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  chipSelected: {
    backgroundColor: Colors.successText,
  },
  chipTextSelected: {
    color: Colors.white,
  },
  dayWeekday: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  dayNumber: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  dayMonth: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  slotChip: {
    width: '22%',
    alignItems: 'center',
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  slotDisabled: {
    opacity: 0.4,
  },
  slotText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  slotTextDisabled: {
    textDecorationLine: 'line-through',
  },
  noteInput: {
    minHeight: 80,
    maxHeight: 140,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.text,
    textAlignVertical: 'top',
  },
  summary: {
    marginVertical: Spacing.lg,
    gap: Spacing.xs,
  },
  summaryTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textSecondary,
  },
  summaryLine: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  summaryPrice: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: Colors.textLink,
  },
  summaryHint: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  errorText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
    marginVertical: Spacing.md,
  },
});
