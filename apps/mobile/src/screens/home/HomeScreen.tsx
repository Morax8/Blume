/**
 * Layar utama: sapaan user, tombol scan, dan daftar riwayat deteksi.
 *
 * @format
 */

import React, { useCallback, useRef, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Platform,
  Pressable,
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
import { Button } from '../../components/common/Button';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { DetectionHistoryCard } from '../../components/cards/DetectionHistoryCard';
import { ChatPreviewCard } from '../../components/cards/ChatPreviewCard';
import { detectionService } from '../../services/detectionService';
import { useAuthStore } from '../../store/useAuthStore';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius } from '../../utils/constants';
import type { DetectionHistoryItem } from '../../types/detection';
import type { ChatPreviewItem } from '../../types/user';
import type { HomeStackParamList, MainTabParamList } from '../../types/navigation';

/**
 * CompositeScreenProps: stack Home + tab utama, agar bisa navigate
 * lintas-tab secara type-safe (mis. ke ScanTab).
 */
type Props = CompositeScreenProps<
  NativeStackScreenProps<HomeStackParamList, 'Home'>,
  BottomTabScreenProps<MainTabParamList>
>;

const SectionHeader: React.FC<{ title: string; onSeeAll: () => void }> = ({
  title,
  onSeeAll,
}) => (
  <View
    style={{ 
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
     }}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <Pressable onPress={onSeeAll} hitSlop={8}>
      <Text style={styles.seeAll}>Lihat semua</Text>
    </Pressable>
  </View>
)

type MenuTab = {
  id: string;
  title: string;
  icon: string;
  onPress: () => void;
};

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const user = useAuthStore((state) => state.user);

  const [history, setHistory] = useState<DetectionHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatPreviewItem[]>([]);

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

  const menuTabs: MenuTab[] = [
    {
      id: 'scan',
      title: 'AI Scan',
      icon: 'camera-outline',
      onPress: () => navigation.navigate('ScanTab')
    }
  ]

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

  const fetchChats = useCallback(async (): Promise<void> => {
    // SEMENTARA: data contoh. Ganti dengan chatService.getRooms() nanti.
    const sample: ChatPreviewItem[] = [
      {
        id: '1',
        doctorId: 'doc-1',
        doctorName: 'dr. Ayu Lestari',
        lastMessage: 'Silakan kirim foto kulitmu ya.',
        lastMessageAt: new Date().toISOString(),
      },
      {
        id: '2',
        doctorId: 'doc-2',
        doctorName: 'dr. Budi Santoso',
        lastMessage: 'Gunakan salep itu dua kali sehari.',
        lastMessageAt: new Date().toISOString(),
      },
    ];
    setChats(sample);
  }, []);

  // Muat ulang otomatis setiap layar fokus kembali (mis. balik dari ScanResult
  // atau setelah hapus item di HistoryDetail) — riwayat tidak lagi basi.
  useFocusEffect(
    useCallback(() => {
      fetchHistory();
      fetchChats();
    }, [fetchHistory, fetchChats]),
  );

  const handleRefresh = (): void => {
    setRefreshing(true);
    fetchHistory();
    fetchChats();
  };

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
        {/* <View style={styles.logoBadge}>
          <Ionicons name="medkit-outline" size={24} color={Colors.primary} />
        </View> */}
      </View>

      {/* Sheet putih: CTA scan + daftar riwayat */}
      <ScrollView
        style={styles.sheet}
        contentContainerStyle={styles.sheetContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }>
        {/* <Button
          title="Scan Sekarang"
          onPress={() => navigation.navigate('ScanTab')}
        /> */}
        <Text style={styles.sectionTitle}>Perawatan Harian</Text>
        {/* grid utk menu */}
        <View style={styles.menuGrid}>
          <Pressable
            style={styles.menuItem}
            onPress={() => navigation.navigate('ScanTab')}
          >
            <View style={styles.menuIcon}>
              <Ionicons name='camera-outline' size={24} color={Colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Pindai dengan AI</Text>
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => navigation.navigate('ConsultationTab')}
          >
            <View style={styles.menuIcon}>
              <Ionicons name='chatbubble-ellipses-outline' size={24} color={Colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Konsultasi</Text>
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => navigation.navigate('ProfileTab')} // sementara profile dulu krn blm ada tab lokasi/klinik
          >
            <View style={styles.menuIcon}>
              <Ionicons name='medkit-outline' size={24} color={Colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Klinik Terdekat</Text>
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => navigation.navigate('ProfileTab')} // blm ada screen history
          >
            <View style={styles.menuIcon}>
              <Ionicons name='time-outline' size={24} color={Colors.primary} />
            </View>
            <Text style={styles.menuTitle}>Riwayat Pemindaian</Text>
          </Pressable>
        </View>

        {/* <Text style={styles.sectionTitle}>Deteksi Terakhir</Text> */}
        <SectionHeader
          title="Deteksi Terakhir"
          onSeeAll={() => navigation.navigate('HistoryTab')}
        />

        {/* {loading ? (
          <LoadingSpinner />
        ) : (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
            }>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {!error && history.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="camera-outline" size={40} color={Colors.textSecondary} />
                <Text style={styles.emptyText}>
                  Belum ada riwayat. Scan kulitmu pertama kali!
                </Text>
              </View>
            ) : null}
            {history.map((item) => renderItem({ item }))}
          </ScrollView>
        )} */}

        {loading ? (
          <LoadingSpinner />
        ) : (
          <View>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {!error && history.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="camera-outline" size={40} color={Colors.textSecondary} />
                <Text style={styles.emptyText}>
                  Belum ada riwayat. Scan kulitmu pertama kali!
                </Text>
              </View>
            ) : null}
            {history.slice(0, 2).map((item) => renderItem({ item }))}
          </View>
        )}

        {/* <Text style={styles.sectionTitle}>Obrolan Terakhir</Text>
        {chats.length === 0 ? (
          <Text style={styles.emptyText}>Belum ada obrolan dengan dokter.</Text>
        ) : (
          chats.slice(0, 3).map((chat) => (
            <ChatPreviewCard
              key={chat.id}
              item={chat}
              onPress={() =>
                navigation.navigate('ConsultationTab', {
                  screen: 'ChatRoom',
                  params: {doctorId: chat.doctorId, doctorName: chat.doctorName },
                })
              }
            />
          ))
        )} */}

        <SectionHeader
          title="Obrolan Terakhir"
          onSeeAll={() => navigation.navigate('ConsultationTab')}
        />
        {chats.length === 0 ? (
          <Text style={styles.emptyText}>Belum ada obrolan dengan dokter.</Text>
        ) : (
          <View>
            {chats.slice(0, 2).map((chat) => (
              <ChatPreviewCard
                key={chat.id}
                item={chat}
                onPress={() =>
                  navigation.navigate('ConsultationTab', {
                    screen: 'ChatRoom',
                    params: { doctorId: chat.doctorId, doctorName: chat.doctorName },
                  })
                }
              />
            ))}
          </View>
        )}

      </ScrollView>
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
  sheetContent: {
    paddingHorizontal: 24,
    // paddingVertical: 50,
    paddingTop: 50,
    paddingBottom: 80,
    gap: 25,
  },
  SectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAll: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.primary,
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  list: {
    // flex: 1,
    maxHeight: 260,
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
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.md
  },
  menuItem: {
    width: '47%',
    backgroundColor: Colors.offWhite,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
  },
  menuIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.sheet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.text,
    textAlign: 'center',
  },
});
