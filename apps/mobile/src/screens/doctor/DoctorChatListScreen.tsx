/**
 * Daftar percakapan dokter. Sesi yang sedang berlangsung dikelompokkan di atas,
 * sisanya diurutkan dari pesan terbaru. Ada kolom cari nama pasien.
 * Tap membuka ChatRoom dengan booking acuan dari server.
 *
 * @format
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Avatar } from '../../components/common/Avatar';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { PhaseChip } from '../../components/consultation/PhaseChip';
import { doctorPortalService } from '../../services/doctorPortalService';
import { pesanError } from '../../utils/apiError';
import {
  BorderRadius,
  Colors,
  FontFamily,
  FontSize,
  Shadows,
  Spacing,
} from '../../utils/constants';
import { formatChatTime } from '../../utils/formatters';
import type { DoctorChatStackParamList } from '../../types/navigation';
import type { DoctorRoom } from '../../types/user';

type Props = NativeStackScreenProps<DoctorChatStackParamList, 'DoctorChatList'>;

/** Waktu pesan terakhir; percakapan tanpa pesan ditaruh paling bawah. */
const lastAt = (r: DoctorRoom): number =>
  r.lastMessageAt ? Date.parse(r.lastMessageAt) || 0 : 0;

const byLatest = (a: DoctorRoom, b: DoctorRoom): number =>
  lastAt(b) - lastAt(a);

const ARCHIVE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Percakapan yang tidak lagi perlu di daftar utama: sesi tidak berlangsung dan
 * sepi lebih dari 7 hari, atau tidak pernah ada pesan (kecuali sesinya belum
 * mulai). Dihitung ulang tiap render, jadi pesan/sesi baru memunculkannya lagi.
 */
function isArchived(r: DoctorRoom, now: number): boolean {
  if (r.phase === 'active') {
    return false;
  }
  if (!r.lastMessageAt) {
    return r.phase !== 'upcoming';
  }
  return now - lastAt(r) > ARCHIVE_AFTER_MS;
}

export const DoctorChatListScreen: React.FC<Props> = ({ navigation }) => {
  const [rooms, setRooms] = useState<DoctorRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [archiveOpen, setArchiveOpen] = useState(false);

  // Dimuat ulang tiap kali tab dibuka: booking acuan bisa berubah seiring waktu.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setError(null);
      doctorPortalService
        .listRooms()
        .then(data => {
          if (!cancelled) {
            setRooms(data);
          }
        })
        .catch(err => {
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

  const { active, others, archived } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    const shown = rooms
      .filter(r => !q || r.patient.name.toLowerCase().includes(q))
      .sort(byLatest);
    return {
      active: shown.filter(r => r.phase === 'active'),
      others: shown.filter(r => r.phase !== 'active' && !isArchived(r, now)),
      archived: shown.filter(r => isArchived(r, now)),
    };
  }, [rooms, query]);
  // Saat mencari, hasil arsip langsung ditampilkan agar pasien lama mudah ketemu.
  const showArchive = archiveOpen || query.trim().length > 0;

  const open = (room: DoctorRoom): void => {
    if (room.appointmentId) {
      navigation.navigate('DoctorChatRoom', {
        appointmentId: room.appointmentId,
        patientName: room.patient.name,
      });
    }
  };

  const renderRow = (room: DoctorRoom, index: number): React.JSX.Element => {
    const isActive = room.phase === 'active';
    return (
      <Pressable
        key={room.roomId}
        testID={`room-${room.roomId}`}
        accessibilityRole="button"
        accessibilityLabel={`Chat dengan ${room.patient.name}`}
        disabled={!room.appointmentId}
        onPress={() => open(room)}
        style={({ pressed }) => [
          styles.row,
          index > 0 && styles.rowDivider,
          pressed && styles.rowPressed,
        ]}
      >
        <Avatar
          name={room.patient.name}
          uri={room.patient.avatarUrl}
          online={isActive}
        />
        <View style={styles.rowBody}>
          <View style={styles.rowLine}>
            <Text style={styles.name} numberOfLines={1}>
              {room.patient.name}
            </Text>
            {room.lastMessageAt ? (
              <Text style={[styles.time, isActive && styles.timeActive]}>
                {formatChatTime(room.lastMessageAt)}
              </Text>
            ) : null}
          </View>
          <View style={styles.rowLine}>
            <Text
              style={[
                styles.lastMessage,
                !room.lastMessage && styles.lastMessageEmpty,
              ]}
              numberOfLines={1}
            >
              {room.lastMessage ?? 'Belum ada pesan'}
            </Text>
            {room.phase && !isActive ? <PhaseChip phase={room.phase} /> : null}
          </View>
        </View>
      </Pressable>
    );
  };

  const section = (
    title: string,
    list: DoctorRoom[],
    live = false,
  ): React.JSX.Element | null =>
    list.length === 0 ? null : (
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          {live ? <View style={styles.liveDot} /> : null}
          <Text style={styles.sectionTitle}>{title}</Text>
          <Text style={styles.sectionCount}>{list.length}</Text>
        </View>
        <View style={styles.group}>{list.map(renderRow)}</View>
      </View>
    );

  const noMatch =
    !loading &&
    !error &&
    rooms.length > 0 &&
    active.length + others.length + archived.length === 0;

  return (
    <SubScreen title="Chat Pasien">
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={Colors.textSecondary} />
        <TextInput
          testID="chat-search"
          value={query}
          onChangeText={setQuery}
          placeholder="Cari pasien"
          placeholderTextColor={Colors.textPlaceholder}
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hapus pencarian"
            hitSlop={8}
            onPress={() => setQuery('')}
          >
            <Ionicons
              name="close-circle"
              size={18}
              color={Colors.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>

      {loading ? <LoadingSpinner /> : null}
      {!loading && error ? <Text style={styles.errorText}>{error}</Text> : null}

      {!loading && !error && rooms.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="chatbubbles-outline"
              size={32}
              color={Colors.textOnSecondary}
            />
          </View>
          <Text style={styles.emptyTitle}>Belum ada percakapan.</Text>
          <Text style={styles.emptyText}>
            Chat dengan pasien muncul di sini setelah sesi konsultasi dibuka.
          </Text>
        </View>
      ) : null}

      {noMatch ? (
        <Text style={styles.noMatch}>
          {`Tidak ada pasien bernama "${query.trim()}"`}
        </Text>
      ) : null}

      {!loading && !error ? (
        <>
          {section('Sesi berlangsung', active, true)}
          {section(
            active.length > 0 ? 'Percakapan lain' : 'Semua percakapan',
            others,
          )}
          {archived.length > 0 ? (
            <View style={styles.section}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showArchive }}
                onPress={() => setArchiveOpen(o => !o)}
                style={styles.sectionHead}
              >
                <Ionicons
                  name="archive-outline"
                  size={16}
                  color={Colors.textSecondary}
                />
                <Text style={styles.sectionTitle}>Arsip</Text>
                <Text style={styles.sectionCount}>{archived.length}</Text>
                <View style={styles.spacer} />
                <Ionicons
                  name={showArchive ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={Colors.textSecondary}
                />
              </Pressable>
              {showArchive ? (
                <View style={styles.group}>{archived.map(renderRow)}</View>
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    height: 46,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.surfaceMuted,
    marginBottom: Spacing.lg,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.text,
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  sectionTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textBody,
  },
  sectionCount: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: Colors.textSecondary,
  },
  spacer: {
    flex: 1,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.dotOnline,
  },
  group: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    paddingHorizontal: Spacing.md,
    ...Shadows.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 14,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.divider,
  },
  rowPressed: {
    opacity: 0.6,
  },
  rowBody: {
    flex: 1,
    gap: 4,
  },
  rowLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  time: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  timeActive: {
    fontFamily: FontFamily.semiBold,
    color: Colors.link,
  },
  lastMessage: {
    flex: 1,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
  },
  lastMessageEmpty: {
    fontStyle: 'italic',
    color: Colors.textSecondary,
  },
  errorText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
    marginVertical: Spacing.lg,
  },
  noMatch: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginVertical: Spacing.lg,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
    marginBottom: Spacing.sm,
  },
  emptyTitle: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  emptyText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});
