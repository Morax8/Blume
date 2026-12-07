/**
 * Jadwal Saya: daftar booking konsultasi beserta fase dan aksinya.
 *
 * @format
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {
  useFocusEffect,
  type CompositeScreenProps,
} from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { AttachedScan } from '../../components/consultation/AttachedScan';
import { PhaseChip } from '../../components/consultation/PhaseChip';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { appointmentService } from '../../services/appointmentService';
import { pesanError } from '../../utils/apiError';
import { currentPhase } from '../../utils/appointment';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatWibDate, formatWibTime } from '../../utils/wib';
import type {
  MainTabParamList,
  ScheduleStackParamList,
} from '../../types/navigation';
import type { Appointment } from '../../types/user';

type Props = CompositeScreenProps<
  NativeStackScreenProps<ScheduleStackParamList, 'MyAppointments'>,
  BottomTabScreenProps<MainTabParamList>
>;

const TICK_MS = 30 * 1000;

export const MyAppointmentsScreen: React.FC<Props> = ({ navigation }) => {
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const loadedAt = useRef(Date.now());

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const data = await appointmentService.list();
      loadedAt.current = Date.now();
      setNow(loadedAt.current);
      setItems(data);
    } catch (err) {
      setError(`Gagal memuat jadwal. ${pesanError(err)}`);
    } finally {
      setLoading(false);
    }
  }, []);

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

  const confirmCancel = (item: Appointment): void => {
    Alert.alert(
      'Batalkan booking',
      `Batalkan konsultasi dengan ${item.doctor.name}?`,
      [
        { text: 'Tidak', style: 'cancel' },
        {
          text: 'Batalkan',
          style: 'destructive',
          onPress: async () => {
            try {
              await appointmentService.cancel(item.id);
            } catch (err) {
              Alert.alert('Batalkan booking', pesanError(err));
            }
            load();
          },
        },
      ],
    );
  };

  const openChat = (item: Appointment): void =>
    navigation.navigate('ChatRoom', {
      doctorId: item.doctorId,
      doctorName: item.doctor.name,
      appointmentId: item.id,
    });

  return (
    <SubScreen title="Jadwal Saya">
      {loading ? <LoadingSpinner /> : null}
      {!loading && error ? <Text style={styles.errorText}>{error}</Text> : null}

      {!loading && !error && items.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons
            name="calendar-outline"
            size={40}
            color={Colors.textSecondary}
          />
          <Text style={styles.emptyText}>
            Belum ada jadwal. Booking dokter dari daftar dokter.
          </Text>
          <Button
            title="Lihat Dokter"
            onPress={() =>
              navigation.navigate('ConsultationTab', { screen: 'DoctorList' })
            }
          />
        </View>
      ) : null}

      {!loading
        ? items.map(item => {
            const phase = currentPhase(item, loadedAt.current, now);
            return (
              <Card key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.doctorName} numberOfLines={1}>
                    {item.doctor.name}
                  </Text>
                  <PhaseChip phase={phase} />
                </View>
                <Text style={styles.dateText}>
                  {formatWibDate(item.startsAt)}
                </Text>
                <Text style={styles.timeText}>
                  {`${formatWibTime(item.startsAt)}-${formatWibTime(
                    item.endsAt,
                  )} WIB`}
                </Text>
                {item.note ? (
                  <Text style={styles.note}>{item.note}</Text>
                ) : null}
                {item.detection ? <AttachedScan scan={item.detection} /> : null}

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
                {phase === 'finished' && item.hasNote ? (
                  <Button
                    title="Lihat catatan"
                    variant="outline"
                    onPress={() =>
                      navigation.navigate('AppointmentDetail', {
                        appointmentId: item.id,
                      })
                    }
                  />
                ) : null}
                {phase === 'upcoming' ? (
                  <Button
                    title="Batalkan"
                    variant="outline"
                    onPress={() => confirmCancel(item)}
                  />
                ) : null}
              </Card>
            );
          })
        : null}
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.md,
    gap: Spacing.xs,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  doctorName: {
    flex: 1,
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  dateText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
  },
  timeText: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.bold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  note: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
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
    maxWidth: 260,
  },
});
