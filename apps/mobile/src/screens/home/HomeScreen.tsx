/**
 * Layar utama: sapaan, hero scan, aksi cepat, riwayat deteksi, dan dokter.
 *
 * @format
 */

import React, { useCallback, useRef, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { NotificationBell } from '../../components/common/NotificationBell';
import { DetectionHistoryCard } from '../../components/cards/DetectionHistoryCard';
import { HomeDoctorCarousel } from '../../components/home/HomeDoctorCarousel';
import { HomeHeroCard } from '../../components/home/HomeHeroCard';
import { HomeQuickActions } from '../../components/home/HomeQuickActions';
import { detectionService } from '../../services/detectionService';
import { doctorService } from '../../services/doctorService';
import { useAuthStore } from '../../store/useAuthStore';
import { BandScreen } from '../../components/common/BandScreen';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { DetectionHistoryItem } from '../../types/detection';
import type { Doctor } from '../../types/user';
import type {
  HomeStackParamList,
  MainTabParamList,
} from '../../types/navigation';

/**
 * CompositeScreenProps: stack Home + tab utama, agar bisa navigate
 * lintas-tab secara type-safe (mis. ke ScanTab).
 */
type Props = CompositeScreenProps<
  NativeStackScreenProps<HomeStackParamList, 'Home'>,
  BottomTabScreenProps<MainTabParamList>
>;

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const user = useAuthStore(state => state.user);

  const [history, setHistory] = useState<DetectionHistoryItem[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const listRef = useRef<FlatList<DetectionHistoryItem>>(null);
  const historyY = useRef(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Back hardware 2x baru keluar app (hanya Android; HomeScreen = root tab).
  const exitReady = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') {
        return;
      }
      let resetTimer: ReturnType<typeof setTimeout> | undefined;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (exitReady.current) {
            // Tekanan kedua dalam 2 detik -> biarkan sistem menutup app.
            return false;
          }
          exitReady.current = true;
          ToastAndroid.show(
            'Tekan sekali lagi untuk keluar',
            ToastAndroid.SHORT,
          );
          resetTimer = setTimeout(() => {
            exitReady.current = false;
          }, 2000);
          // Tekanan pertama -> tahan, jangan keluar.
          return true;
        },
      );
      return () => {
        subscription.remove();
        if (resetTimer) {
          clearTimeout(resetTimer);
        }
        exitReady.current = false;
      };
    }, []),
  );

  const fetchHistory = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const data = await detectionService.getHistory();
      setHistory(data);
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Dokter hanya pelengkap: bila gagal dimuat, bagiannya disembunyikan tanpa error.
  const fetchDoctors = useCallback(async (): Promise<void> => {
    try {
      const data = await doctorService.getDoctors();
      setDoctors(data.slice(0, 5));
    } catch {
      setDoctors([]);
    }
  }, []);

  // Muat ulang otomatis setiap layar fokus kembali (mis. balik dari ScanResult
  // atau setelah hapus item di HistoryDetail) — riwayat tidak lagi basi.
  useFocusEffect(
    useCallback(() => {
      fetchHistory();
      fetchDoctors();
    }, [fetchHistory, fetchDoctors]),
  );

  const handleRefresh = (): void => {
    setRefreshing(true);
    fetchHistory();
    fetchDoctors();
  };

  const goToDoctorList = (): void =>
    navigation.navigate('ConsultationTab', { screen: 'DoctorList' });

  const renderItem = ({
    item,
  }: {
    item: DetectionHistoryItem;
  }): React.JSX.Element => (
    <DetectionHistoryCard
      key={item.id}
      item={item}
      onPress={() =>
        navigation.navigate('HistoryDetail', { detectionId: item.id })
      }
    />
  );

  return (
    <BandScreen
      level="root"
      title={
        <Text style={styles.greeting} numberOfLines={1}>
          Halo, {user?.name ?? 'Sahabat Sehat'}{' '}
          <Ionicons name="heart" size={22} color={Colors.brandAccent} />
        </Text>
      }
      right={
        <NotificationBell
          onPress={() => navigation.navigate('NotificationCenter' as never)}
        />
      }
    >
      <FlatList
        ref={listRef}
        data={loading ? [] : history}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.content}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        ListHeaderComponent={
          <>
            <HomeHeroCard onScan={() => navigation.navigate('ScanTab')} />

            <HomeQuickActions
              onConsult={goToDoctorList}
              onSchedule={() =>
                navigation.navigate('ScheduleTab', { screen: 'MyAppointments' })
              }
              onHistory={() =>
                listRef.current?.scrollToOffset({
                  offset: historyY.current,
                  animated: true,
                })
              }
              onFacilities={() => navigation.navigate('Facilities')}
            />

            <View
              style={styles.historySection}
              onLayout={e => {
                historyY.current = e.nativeEvent.layout.y;
              }}
            >
              <Text style={styles.sectionTitle}>Riwayat Deteksi</Text>

              {loading ? <LoadingSpinner /> : null}
              {!loading && error ? (
                <Text style={styles.errorText}>{error}</Text>
              ) : null}
              {!loading && !error && history.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons
                    name="camera-outline"
                    size={40}
                    color={Colors.textSecondary}
                  />
                  <Text style={styles.emptyText}>
                    Belum ada riwayat. Scan kulitmu pertama kali!
                  </Text>
                </View>
              ) : null}
            </View>
          </>
        }
        ListFooterComponent={
          <HomeDoctorCarousel
            doctors={doctors}
            onBook={doctor =>
              navigation.navigate('ConsultationTab', {
                screen: 'Booking',
                params: { doctorId: doctor.id, doctorName: doctor.name },
              })
            }
            onSeeAll={goToDoctorList}
          />
        }
      />
    </BandScreen>
  );
};

const styles = StyleSheet.create({
  greeting: {
    fontSize: 24,
    fontFamily: FontFamily.bold,
    color: Colors.textOnBand,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: Spacing.xl,
    gap: 24,
  },
  historySection: {
    gap: Spacing.sm + 4,
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  errorText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
    marginVertical: Spacing.lg,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  emptyText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.md,
    maxWidth: 240,
  },
});
