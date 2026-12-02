/**
 * Daftar lengkap riwayat deteksi. Tap kartu -> HistoryDetail.
 *
 * @format
 */

import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { DetectionHistoryCard } from '../../components/cards/DetectionHistoryCard';
import { detectionService } from '../../services/detectionService';
import { pesanError } from '../../utils/apiError';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { DetectionHistoryItem } from '../../types/detection';
import type { HomeStackParamList } from '../../types/navigation';

type Props = NativeStackScreenProps<HomeStackParamList, 'HistoryList'>;

export const HistoryListScreen: React.FC<Props> = ({ navigation }) => {
  const [history, setHistory] = useState<DetectionHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  // Muat ulang tiap layar fokus (mis. setelah hapus item di HistoryDetail).
  useFocusEffect(
    useCallback(() => {
      fetchHistory();
    }, [fetchHistory]),
  );

  const handleRefresh = (): void => {
    setRefreshing(true);
    fetchHistory();
  };

  const renderItem = ({ item }: { item: DetectionHistoryItem }): React.JSX.Element => (
    <DetectionHistoryCard
      item={item}
      onPress={() => navigation.navigate('HistoryDetail', { detectionId: item.id })}
    />
  );

  return (
    <View style={styles.container}>
      {/* Back + judul di atas latar hijau */}
      <Pressable
        onPress={() => navigation.goBack()}
        hitSlop={8}
        style={styles.backButton}>
        <Ionicons name="chevron-back" size={24} color={Colors.text} />
      </Pressable>
      <View style={styles.titleWrap}>
        <Text style={styles.title} numberOfLines={1}>
          Riwayat Pemindaian
        </Text>
      </View>

      {/* Sheet putih: daftar riwayat */}
      <View style={styles.sheet}>
        {loading ? (
          <LoadingSpinner />
        ) : (
          <FlatList
            data={history}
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
                  Belum ada riwayat. Scan kulitmu pertama kali!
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
  backButton: {
    position: 'absolute',
    left: 12,
    top: 40,
    width: 45,
    height: 45,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  titleWrap: {
    position: 'absolute',
    top: 45,
    left: 64,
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