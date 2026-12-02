/**
 * Layar utama: sapaan, hero scan, aksi cepat, riwayat deteksi, dan dokter.
 *
 * @format
 */

import React, { useCallback, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  type ScrollViewInstance,
  RefreshControl,
  ScrollView,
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
import { DetectionHistoryCard } from '../../components/cards/DetectionHistoryCard';
import { HomeDoctorCarousel } from '../../components/home/HomeDoctorCarousel';
import { HomeHeroCard } from '../../components/home/HomeHeroCard';
import { HomeQuickActions } from '../../components/home/HomeQuickActions';
import { detectionService } from '../../services/detectionService';
import { doctorService } from '../../services/doctorService';
import { useAuthStore } from '../../store/useAuthStore';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius } from '../../utils/constants';
import type { DetectionHistoryItem } from '../../types/detection';
import type { Doctor } from '../../types/user';
import type { HomeStackParamList, MainTabParamList } from '../../types/navigation';

/**
 * CompositeScreenProps: stack Home + tab utama, agar bisa navigate
 * lintas-tab secara type-safe (mis. ke ScanTab).
 */
type Props = CompositeScreenProps<
  NativeStackScreenProps<HomeStackParamList, 'Home'>,
  BottomTabScreenProps<MainTabParamList>
>;

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const user = useAuthStore((state) => state.user);

  const [history, setHistory] = useState<DetectionHistoryItem[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const scrollRef = useRef<ScrollViewInstance>(null);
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
          ToastAndroid.show('Tekan sekali lagi untuk keluar', ToastAndroid.SHORT);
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

  const renderItem = ({ item }: { item: DetectionHistoryItem }): React.JSX.Element => (
    <DetectionHistoryCard
      key={item.id}
      item={item}
      onPress={() => navigation.navigate('HistoryDetail', { detectionId: item.id })}
    />
  );

  return (
    <View style={styles.container}>
      {/* Sapaan user di atas latar hijau, di atas sheet */}
      <View style={styles.greetingRow}>
        <Text style={styles.greeting} numberOfLines={1}>
          Halo, {user?.name ?? 'Sahabat Sehat'}{' '}
          <Ionicons name="heart" size={22} color={Colors.pink} />
        </Text>
        <View style={styles.logoBadge}>
          <Ionicons name="medkit-outline" size={24} color={Colors.primary} />
        </View>
      </View>

      {/* Sheet putih: hero, aksi cepat, riwayat, dokter */}
      <View style={styles.sheet}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }>
          <HomeHeroCard onScan={() => navigation.navigate('ScanTab')} />

          <HomeQuickActions
            onConsult={goToDoctorList}
            onSchedule={() => navigation.navigate('ScheduleTab', { screen: 'MyAppointments' })}
            onHistory={() =>
              scrollRef.current?.scrollTo({ y: historyY.current, animated: true })
            }
            onFaq={() => navigation.navigate('ProfileTab', { screen: 'Help' })}
          />

          <View
            style={styles.historySection}
            onLayout={(e) => {
              historyY.current = e.nativeEvent.layout.y;
            }}>
            <Text style={styles.sectionTitle}>Riwayat Deteksi</Text>

            {loading ? <LoadingSpinner /> : null}
            {!loading && error ? <Text style={styles.errorText}>{error}</Text> : null}
            {!loading && !error && history.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="camera-outline" size={40} color={Colors.textSecondary} />
                <Text style={styles.emptyText}>
                  Belum ada riwayat. Scan kulitmu pertama kali!
                </Text>
              </View>
            ) : null}
            {!loading ? history.map((item) => renderItem({ item })) : null}
          </View>

          <HomeDoctorCarousel
            doctors={doctors}
            onBook={(doctor) =>
              navigation.navigate('ConsultationTab', {
                screen: 'Booking',
                params: { doctorId: doctor.id, doctorName: doctor.name },
              })
            }
            onSeeAll={goToDoctorList}
          />
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  greetingRow: {
    position: 'absolute',
    top: 85,
    left: 24,
    right: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  greeting: {
    flex: 1,
    fontSize: 24,
    fontFamily: FontFamily.bold,
    color: Colors.black,
    marginRight: Spacing.sm,
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.sheet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    flex: 1,
    marginTop: 136,
    backgroundColor: Colors.sheet,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    overflow: 'hidden',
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
