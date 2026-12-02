/**
 * Daftar percakapan dokter: pasien, pesan terakhir, dan fase booking acuan.
 * Tap membuka ChatRoom dengan booking acuan dari server.
 *
 * @format
 */

import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { PhaseChip } from '../../components/consultation/PhaseChip';
import { doctorPortalService } from '../../services/doctorPortalService';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatChatTime } from '../../utils/formatters';
import type { DoctorChatStackParamList } from '../../types/navigation';
import type { DoctorRoom } from '../../types/user';

type Props = NativeStackScreenProps<DoctorChatStackParamList, 'DoctorChatList'>;

export const DoctorChatListScreen: React.FC<Props> = ({ navigation }) => {
  const [rooms, setRooms] = useState<DoctorRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dimuat ulang tiap kali tab dibuka: booking acuan bisa berubah seiring waktu.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setError(null);
      doctorPortalService
        .listRooms()
        .then((data) => {
          if (!cancelled) {
            setRooms(data);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(`Gagal memuat percakapan. ${pesanError(err)}`);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return (
    <SubScreen title="Chat Pasien">
      {loading ? <LoadingSpinner /> : null}
      {!loading && error ? <Text style={styles.errorText}>{error}</Text> : null}
      {!loading && !error && rooms.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="chatbubbles-outline" size={40} color={Colors.textSecondary} />
          <Text style={styles.emptyText}>Belum ada percakapan.</Text>
        </View>
      ) : null}

      {!loading
        ? rooms.map((room) => {
            const appointmentId = room.appointmentId;
            return (
              <Pressable
                key={room.roomId}
                testID={`room-${room.roomId}`}
                disabled={!appointmentId}
                onPress={() =>
                  appointmentId
                    ? navigation.navigate('DoctorChatRoom', {
                        appointmentId,
                        patientName: room.patient.name,
                      })
                    : undefined
                }>
                <Card style={styles.card}>
                  <View style={styles.header}>
                    <Text style={styles.name} numberOfLines={1}>
                      {room.patient.name}
                    </Text>
                    {room.phase ? <PhaseChip phase={room.phase} /> : null}
                  </View>
                  <View style={styles.header}>
                    <Text style={styles.lastMessage} numberOfLines={1}>
                      {room.lastMessage ?? 'Belum ada pesan'}
                    </Text>
                    {room.lastMessageAt ? (
                      <Text style={styles.time}>{formatChatTime(room.lastMessageAt)}</Text>
                    ) : null}
                  </View>
                </Card>
              </Pressable>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  lastMessage: {
    flex: 1,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
  },
  time: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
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
  },
});
