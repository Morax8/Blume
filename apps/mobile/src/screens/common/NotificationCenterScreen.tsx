/**
 * Pusat notifikasi (pasien dan dokter): daftar terbaru, tandai dibaca, dan
 * buka targetnya (detail booking atau chat).
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { doctorPortalService } from '../../services/doctorPortalService';
import { notificationService } from '../../services/notificationService';
import { useAuthStore } from '../../store/useAuthStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatRelativeTime } from '../../utils/formatters';
import {
  isDoctor,
  type AppNotification,
  type NotificationKind,
} from '../../types/user';
import type { RootStackParamList } from '../../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'NotificationCenter'>;

const ICONS: Record<
  NotificationKind,
  React.ComponentProps<typeof Ionicons>['name']
> = {
  booking_new: 'calendar-outline',
  booking_cancelled: 'close-circle-outline',
  message: 'chatbubble-ellipses-outline',
  note_published: 'document-text-outline',
  session_soon: 'alarm-outline',
};

export const NotificationCenterScreen: React.FC<Props> = ({ navigation }) => {
  const doctor = useAuthStore(state => isDoctor(state.user));
  const setUnread = useNotificationStore(state => state.setUnread);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const data = await notificationService.list();
      setItems(data);
      setUnread(data.filter(n => !n.read).length);
    } catch (err) {
      setItems([]);
      setError(pesanError(err));
    }
  }, [setUnread]);

  useEffect(() => {
    load();
  }, [load]);

  const markLocal = (predicate: (n: AppNotification) => boolean): void => {
    setItems(current => {
      if (!current) {
        return current;
      }
      const next = current.map(n => (predicate(n) ? { ...n, read: true } : n));
      setUnread(next.filter(n => !n.read).length);
      return next;
    });
  };

  // popTo, bukan navigate: di v7 navigate('Doctor'/'Main') dari layar ini
  // mendorong tab navigator kedua ke root stack. popTo kembali ke yang ada.
  const openTarget = async (n: AppNotification): Promise<void> => {
    if (!n.targetId) {
      return;
    }
    if (n.targetType === 'appointment') {
      if (doctor) {
        navigation.popTo('Doctor', {
          screen: 'DoctorScheduleTab',
          params: {
            screen: 'DoctorAppointmentDetail',
            params: { appointmentId: n.targetId },
          },
        });
      } else {
        navigation.popTo('Main', {
          screen: 'ScheduleTab',
          params: {
            screen: 'AppointmentDetail',
            params: { appointmentId: n.targetId },
          },
        });
      }
      return;
    }
    if (n.targetType === 'room') {
      if (!doctor) {
        // Pasien membuka chat dari Jadwal Saya (tombol "Masuk Chat" pada sesi berjalan).
        navigation.popTo('Main', {
          screen: 'ScheduleTab',
          params: { screen: 'MyAppointments' },
        });
        return;
      }
      const rooms = await doctorPortalService.listRooms().catch(() => []);
      const room = rooms.find(r => r.roomId === n.targetId);
      if (room?.appointmentId) {
        navigation.popTo('Doctor', {
          screen: 'DoctorChatTab',
          params: {
            screen: 'DoctorChatRoom',
            params: {
              appointmentId: room.appointmentId,
              patientName: room.patient.name,
            },
          },
        });
      } else {
        navigation.popTo('Doctor', {
          screen: 'DoctorChatTab',
          params: { screen: 'DoctorChatList' },
        });
      }
    }
  };

  const handlePress = async (n: AppNotification): Promise<void> => {
    if (!n.read) {
      markLocal(x => x.id === n.id);
      notificationService.markRead(n.id).catch(() => undefined);
    }
    await openTarget(n);
  };

  const handleReadAll = async (): Promise<void> => {
    try {
      await notificationService.markAllRead();
      markLocal(() => true);
      setUnread(0);
    } catch (err) {
      setError(pesanError(err));
    }
  };

  const hasUnread = items?.some(n => !n.read) ?? false;

  return (
    <SubScreen title="Notifikasi" onBack={() => navigation.goBack()}>
      {items === null ? <LoadingSpinner /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {items !== null && items.length === 0 && !error ? (
        <View style={styles.empty}>
          <Ionicons
            name="notifications-off-outline"
            size={40}
            color={Colors.textSecondary}
          />
          <Text style={styles.emptyText}>Belum ada notifikasi.</Text>
        </View>
      ) : null}
      {hasUnread ? (
        <Button
          title="Tandai semua dibaca"
          variant="outline"
          onPress={handleReadAll}
        />
      ) : null}
      {items?.map(n => (
        <Pressable
          key={n.id}
          testID={`notif-${n.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${n.read ? '' : 'Belum dibaca. '}${n.title}. ${
            n.body
          }`}
          onPress={() => handlePress(n)}
          style={[styles.item, !n.read && styles.itemUnread]}
        >
          <View style={styles.icon}>
            <Ionicons
              name={ICONS[n.kind] ?? 'notifications-outline'}
              size={20}
              color={Colors.link}
            />
          </View>
          <View style={styles.textCol}>
            <Text
              style={[styles.title, !n.read && styles.titleUnread]}
              numberOfLines={1}
            >
              {n.title}
            </Text>
            <Text style={styles.body} numberOfLines={2}>
              {n.body}
            </Text>
            <Text style={styles.time}>{formatRelativeTime(n.createdAt)}</Text>
          </View>
          {!n.read ? (
            <View testID={`unread-dot-${n.id}`} style={styles.dot} />
          ) : null}
        </Pressable>
      ))}
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  itemUnread: {
    backgroundColor: Colors.surfaceMuted,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.medium,
    color: Colors.text,
  },
  titleUnread: {
    fontFamily: FontFamily.bold,
  },
  body: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
  },
  time: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: Spacing.sm,
    backgroundColor: Colors.dotOnline,
  },
  error: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
    marginVertical: Spacing.md,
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
  },
});
