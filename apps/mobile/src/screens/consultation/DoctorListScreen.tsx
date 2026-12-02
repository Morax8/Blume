/**
 * Daftar dokter untuk konsultasi. Tap Booking -> pilih tanggal dan jam.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { DoctorCard } from '../../components/cards/DoctorCard';
import { doctorService } from '../../services/doctorService';
import { pesanError } from '../../utils/apiError';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { Doctor } from '../../types/user';
import type { ConsultationStackParamList, MainTabParamList } from '../../types/navigation';

type Props = CompositeScreenProps<
  NativeStackScreenProps<ConsultationStackParamList, 'DoctorList'>,
  BottomTabScreenProps<MainTabParamList>
>;

export const DoctorListScreen: React.FC<Props> = ({ navigation, route }) => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const fetchDoctors = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const data = await doctorService.getDoctors();
      setDoctors(data);
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const handleRefresh = (): void => {
    setRefreshing(true);
    fetchDoctors();
  };

  // TODO: pindah ke server-side search bila daftar dokter besar.
  const filtered = search.trim()
    ? doctors.filter((doc) =>
        `${doc.name} ${doc.specialization}`
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      )
    : doctors;

  const renderItem = ({ item }: { item: Doctor }): React.JSX.Element => (
    <DoctorCard
      style={styles.card}
      doctor={item}
      onPress={(doctor) => {
        const detectionId = route.params?.detectionId;
        navigation.navigate('Booking', {
          doctorId: doctor.id,
          doctorName: doctor.name,
          ...(detectionId ? { detectionId } : {}),
        });
        // Scan dari detail riwayat hanya untuk booking ini, bukan booking berikutnya.
        if (detectionId) {
          navigation.setParams({ detectionId: undefined });
        }
      }}
    />
  );

  return (
    <View style={styles.container}>
      {/* Judul di atas latar hijau */}
      <View style={styles.titleWrap}>
        <Text style={styles.title}>Konsultasi Dokter</Text>
      </View>

      {/* Sheet putih: search + daftar dokter */}
      <View style={styles.sheet}>
        <Pressable
          onPress={() => navigation.navigate('ScheduleTab', { screen: 'MyAppointments' })}
          hitSlop={8}
          style={styles.scheduleLink}>
          <Ionicons name="calendar-outline" size={16} color={Colors.textLink} />
          <Text style={styles.scheduleText}>Jadwal Saya</Text>
        </Pressable>

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={Colors.textSecondary} />
          <TextInput
            testID="doctor-search"
            style={styles.searchInput}
            placeholder="Cari nama atau spesialisasi…"
            placeholderTextColor={Colors.textPlaceholder}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {loading ? (
          <LoadingSpinner />
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
            }
            ListEmptyComponent={
              error ? (
                <Text style={styles.errorText}>{error}</Text>
              ) : (
                <Text style={styles.emptyText}>
                  Tidak ada dokter yang cocok dengan pencarian.
                </Text>
              )
            }
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  titleWrap: {
    position: 'absolute',
    top: 45,
    left: 31,
    right: 31,
    zIndex: 1,
  },
  title: {
    fontSize: 24,
    fontFamily: FontFamily.semiBold,
    letterSpacing: -0.5,
    color: Colors.text,
  },
  sheet: {
    flex: 1,
    marginTop: 136,
    backgroundColor: Colors.sheet,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    paddingHorizontal: 30,
    paddingVertical: 24,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.md,
    height: 44,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.offWhite,
  },
  searchInput: {
    flex: 1,
    marginLeft: Spacing.sm,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.text,
  },
  card: {
    marginBottom: Spacing.md,
  },
  scheduleLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: Spacing.xs + 2,
    marginBottom: Spacing.sm,
  },
  scheduleText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textLink,
  },
  listContent: {
    paddingBottom: Spacing.xl,
    flexGrow: 1,
  },
  errorText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
    marginVertical: Spacing.xl,
  },
  emptyText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginVertical: Spacing.xl,
  },
});
