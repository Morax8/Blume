/**
 * Jadwal dokter: pilih hari (hari ini + 6), lihat booking pasien per jam,
 * masuk chat saat sesi berlangsung, buka scan, dan ketuk kartu untuk detail
 * booking (catatan konsultasi + riwayat pasien).
 *
 * @format
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { NotificationBell } from '../../components/common/NotificationBell';
import { SubScreen } from '../../components/common/SubScreen';
import { AttachedScan } from '../../components/consultation/AttachedScan';
import { DayChips } from '../../components/consultation/DayChips';
import { PhaseChip } from '../../components/consultation/PhaseChip';
import { doctorPortalService } from '../../services/doctorPortalService';
import { pesanError } from '../../utils/apiError';
import { currentPhase } from '../../utils/appointment';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatWibTime, nextSevenDays } from '../../utils/wib';
import type { DoctorScheduleStackParamList } from '../../types/navigation';
import type { DoctorAppointment } from '../../types/user';

type Props = NativeStackScreenProps<
  DoctorScheduleStackParamList,
  'DoctorSchedule'
>;

const TICK_MS = 30 * 1000;

export const DoctorScheduleScreen: React.FC<Props> = ({ navigation }) => {
  const days = useMemo(() => nextSevenDays(new Date()), []);
  const [dayKey, setDayKey] = useState(days[0].key);
  const [items, setItems] = useState<DoctorAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const loadedAt = useRef(Date.now());

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const data = await doctorPortalService.listAppointments(dayKey);
      loadedAt.current = Date.now();
      setNow(loadedAt.current);
      setItems(data);
    } catch (err) {
      setItems([]);
      setError(`Gagal memuat jadwal. ${pesanError(err)}`);
    } finally {
      setLoading(false);
    }
  }, [dayKey]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Fase dihitung ulang berkala dari jam server saat data dimuat.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const openChat = (item: DoctorAppointment): void =>
    navigation.navigate('DoctorChatRoom', {
      appointmentId: item.id,
      patientName: item.patient.name,
    });

  return (
    <SubScreen
      title="Jadwal Konsultasi"
      right={
        <NotificationBell
          onPress={() => navigation.navigate('NotificationCenter' as never)}
        />
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Atur jam praktik"
        onPress={() => navigation.navigate('DoctorPracticeSchedule')}
        style={({ pressed }) => [styles.practice, pressed && styles.pressed]}
      >
        <View style={styles.practiceIcon}>
          <Ionicons
            name="time-outline"
            size={20}
            color={Colors.textOnSecondary}
          />
        </View>
        <View style={styles.practiceText}>
          <Text style={styles.practiceTitle}>Jam praktik</Text>
          <Text style={styles.practiceSub}>
            Atur hari aktif, jam buka, dan tanggal tutup
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={Colors.textSecondary}
        />
      </Pressable>

      <DayChips days={days} selectedKey={dayKey} onSelect={setDayKey} />

      <View style={styles.list}>
        {loading ? <LoadingSpinner /> : null}
        {!loading && error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : null}
        {!loading && !error && items.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons
              name="calendar-outline"
              size={40}
              color={Colors.textSecondary}
            />
            <Text style={styles.emptyText}>Belum ada jadwal di hari ini.</Text>
          </View>
        ) : null}

        {!loading
          ? items.map(item => {
              const phase = currentPhase(item, loadedAt.current, now);
              return (
                <Card key={item.id} style={styles.card}>
                  <Pressable
                    testID={`appt-${item.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Detail booking ${item.patient.name}`}
                    onPress={() =>
                      navigation.navigate('DoctorAppointmentDetail', {
                        appointmentId: item.id,
                      })
                    }
                    style={styles.cardTap}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={styles.timeText}>
                        {`${formatWibTime(item.startsAt)}-${formatWibTime(
                          item.endsAt,
                        )} WIB`}
                      </Text>
                      <PhaseChip phase={phase} />
                    </View>
                    <Text style={styles.patientName} numberOfLines={1}>
                      {item.patient.name}
                    </Text>
                    {item.note ? (
                      <Text style={styles.note}>{item.note}</Text>
                    ) : null}
                  </Pressable>
                  {item.detection ? (
                    <AttachedScan
                      testID={`scan-${item.id}`}
                      scan={item.detection}
                      onPress={() =>
                        navigation.navigate('DoctorScanDetail', {
                          appointmentId: item.id,
                        })
                      }
                    />
                  ) : null}
                  {phase === 'active' ? (
                    <Button title="Masuk Chat" onPress={() => openChat(item)} />
                  ) : null}
                  {phase === 'finished' ? (
                    <Button
                      title="Lihat Riwayat"
                      variant="outline"
                      onPress={() => openChat(item)}
                    />
                  ) : null}
                </Card>
              );
            })
          : null}
      </View>
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  practice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderRadius: 16,
    backgroundColor: Colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  practiceIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
  },
  practiceText: {
    flex: 1,
    gap: 2,
  },
  practiceTitle: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  practiceSub: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  list: {
    marginTop: Spacing.lg,
  },
  card: {
    marginBottom: Spacing.md,
    gap: Spacing.xs,
  },
  cardTap: {
    gap: Spacing.xs,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  timeText: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  patientName: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  note: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    marginBottom: Spacing.xs,
  },
  errorText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
    marginVertical: Spacing.lg,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xl,
  },
  emptyText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
