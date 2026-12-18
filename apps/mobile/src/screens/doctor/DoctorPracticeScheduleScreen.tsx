/**
 * Jam praktik dokter: pola mingguan (aktif/libur + jam mulai/selesai per 30 menit,
 * 00:00-24:00 WIB termasuk opsi 24 jam) dan tanggal tutup sampai 30 hari ke depan.
 * Booking yang sudah ada tidak berubah; hanya slot kosong yang ikut jadwal baru.
 *
 * @format
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { doctorPortalService } from '../../services/doctorPortalService';
import { pesanError } from '../../utils/apiError';
import {
  BorderRadius,
  Colors,
  FontFamily,
  FontSize,
  Spacing,
} from '../../utils/constants';
import { nextDays } from '../../utils/wib';
import type { DoctorScheduleStackParamList } from '../../types/navigation';
import type { PracticeSchedule } from '../../types/user';

type Props = NativeStackScreenProps<
  DoctorScheduleStackParamList,
  'DoctorPracticeSchedule'
>;

const DAY_NAMES = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];
const STEP = 30;
const EARLIEST = 0;
const LATEST = 24 * 60;
const DEFAULT_START = 9 * 60;
const DEFAULT_END = 17 * 60;
const CLOSURE_DAYS = 31; // hari ini + 30 hari

interface DayRow {
  active: boolean;
  start: number;
  end: number;
}

const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const toHhmm = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
};

const clamp = (value: number): number =>
  Math.min(LATEST, Math.max(EARLIEST, value));

function rowsFrom(schedule: PracticeSchedule): DayRow[] {
  return DAY_NAMES.map((_, weekday) => {
    const item = schedule.weekly.find(w => w.weekday === weekday);
    return item
      ? { active: true, start: toMinutes(item.start), end: toMinutes(item.end) }
      : { active: false, start: DEFAULT_START, end: DEFAULT_END };
  });
}

export const DoctorPracticeScheduleScreen: React.FC<Props> = ({
  navigation,
}) => {
  const dates = useMemo(() => nextDays(new Date(), CLOSURE_DAYS), []);
  const [rows, setRows] = useState<DayRow[] | null>(null);
  const [closures, setClosures] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    doctorPortalService
      .getSchedule()
      .then(schedule => {
        if (!cancelled) {
          setRows(rowsFrom(schedule));
          setClosures(schedule.closures);
        }
      })
      .catch(err => {
        if (!cancelled) {
          setLoadError(pesanError(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const invalid = rows?.some(r => r.active && r.end <= r.start) ?? false;

  const updateRow = (weekday: number, patch: Partial<DayRow>): void => {
    setSaved(false);
    setRows(current =>
      current
        ? current.map((row, i) => (i === weekday ? { ...row, ...patch } : row))
        : current,
    );
  };

  const toggleClosure = (key: string): void => {
    setSaved(false);
    setClosures(current =>
      current.includes(key)
        ? current.filter(k => k !== key)
        : [...current, key].sort(),
    );
  };

  const handleSave = async (): Promise<void> => {
    if (!rows || invalid) {
      return;
    }
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const result = await doctorPortalService.saveSchedule({
        weekly: rows
          .map((row, weekday) => ({ row, weekday }))
          .filter(({ row }) => row.active)
          .map(({ row, weekday }) => ({
            weekday,
            start: toHhmm(row.start),
            end: toHhmm(row.end),
          })),
        closures,
      });
      setRows(rowsFrom(result));
      setClosures(result.closures);
      setSaved(true);
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setSaving(false);
    }
  };

  const stepper = (
    id: string,
    label: string,
    onPress: () => void,
    disabled: boolean,
  ) => (
    <Pressable
      testID={id}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={[styles.stepper, disabled && styles.stepperDisabled]}
    >
      <Ionicons
        name={id.includes('minus') ? 'remove' : 'add'}
        size={16}
        color={disabled ? Colors.textSecondary : Colors.link}
      />
    </Pressable>
  );

  if (!rows) {
    return (
      <SubScreen title="Jam Praktik" onBack={() => navigation.goBack()}>
        {loadError ? (
          <Text style={styles.error}>{loadError}</Text>
        ) : (
          <LoadingSpinner />
        )}
      </SubScreen>
    );
  }

  return (
    <SubScreen title="Jam Praktik" onBack={() => navigation.goBack()}>
      <Text style={styles.hint}>
        Atur jam praktik tiap minggu (WIB). Booking yang sudah ada tidak
        berubah.
      </Text>

      {rows.map((row, weekday) => {
        const rowInvalid = row.active && row.end <= row.start;
        const isFullDay = row.start === EARLIEST && row.end === LATEST;
        return (
          <Card key={DAY_NAMES[weekday]} style={styles.dayCard}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayName}>{DAY_NAMES[weekday]}</Text>
              <Text style={styles.dayRange}>
                {row.active
                  ? isFullDay
                    ? '24 Jam'
                    : `${toHhmm(row.start)}–${toHhmm(row.end)}`
                  : 'Libur'}
              </Text>
              <Switch
                testID={`day-switch-${weekday}`}
                value={row.active}
                onValueChange={active => updateRow(weekday, { active })}
                trackColor={{ false: Colors.border, true: Colors.selected }}
                thumbColor={Colors.white}
              />
            </View>
            {row.active ? (
              <>
                <View style={styles.timeRow}>
                  <Text style={styles.timeLabel}>Mulai</Text>
                  {stepper(
                    `start-minus-${weekday}`,
                    `Mulai ${DAY_NAMES[weekday]} lebih awal`,
                    () => updateRow(weekday, { start: clamp(row.start - STEP) }),
                    row.start <= EARLIEST,
                  )}
                  <Text style={styles.timeValue}>{toHhmm(row.start)}</Text>
                  {stepper(
                    `start-plus-${weekday}`,
                    `Mulai ${DAY_NAMES[weekday]} lebih siang`,
                    () => updateRow(weekday, { start: clamp(row.start + STEP) }),
                    row.start >= LATEST - STEP,
                  )}
                  <Text style={[styles.timeLabel, styles.timeLabelEnd]}>
                    Selesai
                  </Text>
                  {stepper(
                    `end-minus-${weekday}`,
                    `Selesai ${DAY_NAMES[weekday]} lebih awal`,
                    () => updateRow(weekday, { end: clamp(row.end - STEP) }),
                    row.end <= EARLIEST + STEP,
                  )}
                  <Text style={styles.timeValue}>{toHhmm(row.end)}</Text>
                  {stepper(
                    `end-plus-${weekday}`,
                    `Selesai ${DAY_NAMES[weekday]} lebih sore`,
                    () => updateRow(weekday, { end: clamp(row.end + STEP) }),
                    row.end >= LATEST,
                  )}
                </View>
                <View style={styles.quickRow}>
                  <Pressable
                    testID={`full-day-${weekday}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isFullDay }}
                    accessibilityLabel={`Atur ${DAY_NAMES[weekday]} 24 jam`}
                    onPress={() =>
                      updateRow(
                        weekday,
                        isFullDay
                          ? { start: DEFAULT_START, end: DEFAULT_END }
                          : { start: EARLIEST, end: LATEST },
                      )
                    }
                    style={[
                      styles.fullDayChip,
                      isFullDay && styles.fullDayChipActive,
                    ]}
                  >
                    <Ionicons
                      name="time-outline"
                      size={14}
                      color={isFullDay ? Colors.textOnSelected : Colors.link}
                    />
                    <Text
                      style={[
                        styles.fullDayText,
                        isFullDay && styles.fullDayTextActive,
                      ]}
                    >
                      24 Jam (00:00–24:00)
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : null}
            {rowInvalid ? (
              <Text style={styles.error}>
                Jam selesai harus setelah jam mulai
              </Text>
            ) : null}
          </Card>
        );
      })}

      <Text style={styles.sectionTitle}>Tanggal tutup (30 hari ke depan)</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dates}
      >
        {dates.map(day => {
          const closed = closures.includes(day.key);
          return (
            <Pressable
              key={day.key}
              testID={`closure-${day.key}`}
              accessibilityRole="button"
              accessibilityState={{ selected: closed }}
              accessibilityLabel={`${day.weekday} ${day.day} ${day.month}${
                closed ? ', tutup' : ''
              }`}
              onPress={() => toggleClosure(day.key)}
              style={[styles.dateChip, closed && styles.dateChipClosed]}
            >
              <Text
                style={[styles.dateWeekday, closed && styles.dateTextClosed]}
              >
                {day.weekday}
              </Text>
              <Text
                style={[styles.dateNumber, closed && styles.dateTextClosed]}
              >
                {day.day}
              </Text>
              <Text
                style={[styles.dateWeekday, closed && styles.dateTextClosed]}
              >
                {day.month}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={styles.hint}>
        {closures.length > 0
          ? `${closures.length} tanggal ditutup. Ketuk lagi untuk membuka.`
          : 'Ketuk tanggal untuk menutup praktik di hari itu.'}
      </Text>
      <Text style={styles.hint}>Booking yang sudah ada tidak berubah.</Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {saved ? <Text style={styles.success}>Jam praktik disimpan</Text> : null}

      <Button
        title="Simpan"
        onPress={handleSave}
        loading={saving}
        disabled={invalid}
      />
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  hint: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    marginBottom: Spacing.md,
  },
  dayCard: {
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dayName: {
    flex: 1,
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  dayRange: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.textBody,
    marginRight: Spacing.sm,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  timeLabel: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  timeLabelEnd: {
    marginLeft: Spacing.md,
  },
  timeValue: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    minWidth: 44,
    textAlign: 'center',
  },
  stepper: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
  },
  stepperDisabled: {
    backgroundColor: Colors.surfaceMuted,
  },
  quickRow: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
  },
  fullDayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.secondary,
  },
  fullDayChipActive: {
    backgroundColor: Colors.selected,
  },
  fullDayText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: Colors.link,
  },
  fullDayTextActive: {
    color: Colors.textOnSelected,
  },
  sectionTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  dates: {
    gap: Spacing.xs + 2,
    paddingBottom: Spacing.sm,
  },
  dateChip: {
    width: 52,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  dateChipClosed: {
    backgroundColor: Colors.errorLight,
  },
  dateWeekday: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  dateNumber: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  dateTextClosed: {
    color: Colors.error,
  },
  error: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  success: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.link,
    marginBottom: Spacing.md,
  },
});
