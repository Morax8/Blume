/**
 * Faskes Terdekat: rumah sakit dengan poli kulit di sekitar posisi GPS,
 * dengan batas radius (5/10/20/50 km). Ketuk faskes membuka rute di Google Maps.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { facilityService } from '../../services/facilityService';
import {
  LocationError,
  getCurrentLocation,
  type Coords,
} from '../../services/locationService';
import { pesanError } from '../../utils/apiError';
import {
  BorderRadius,
  Colors,
  FontFamily,
  FontSize,
  Spacing,
} from '../../utils/constants';
import { formatKm } from '../../utils/formatters';
import type { HomeStackParamList } from '../../types/navigation';
import type { Facility } from '../../types/user';

type Props = NativeStackScreenProps<HomeStackParamList, 'Facilities'>;

const RADII = [5, 10, 20, 50];

type Phase =
  | 'locating'
  | 'loading'
  | 'ready'
  | 'denied'
  | 'unavailable'
  | 'error';

function openRoute(f: Facility): void {
  Linking.openURL(
    `https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}`,
  ).catch(() => undefined);
}

export const FacilitiesScreen: React.FC<Props> = ({ navigation }) => {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [radius, setRadius] = useState(10);
  const [phase, setPhase] = useState<Phase>('locating');
  const [items, setItems] = useState<Facility[]>([]);
  const [error, setError] = useState<string | null>(null);

  const locate = useCallback(async (): Promise<void> => {
    setPhase('locating');
    try {
      setCoords(await getCurrentLocation());
    } catch (err) {
      setPhase(
        err instanceof LocationError && err.code === 'denied'
          ? 'denied'
          : 'unavailable',
      );
    }
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  useEffect(() => {
    if (!coords) {
      return undefined;
    }
    let cancelled = false;
    setPhase('loading');
    facilityService
      .nearby(coords.lat, coords.lng, radius)
      .then(data => {
        if (!cancelled) {
          setItems(data);
          setPhase('ready');
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(`Gagal memuat faskes. ${pesanError(err)}`);
          setPhase('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [coords, radius]);

  return (
    <SubScreen title="Faskes Terdekat" onBack={() => navigation.goBack()}>
      <Text style={styles.lead}>
        Rumah sakit dengan dokter spesialis kulit di sekitarmu.
      </Text>

      <View style={styles.chips}>
        {RADII.map(r => {
          const selected = r === radius;
          return (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setRadius(r)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text
                style={[styles.chipText, selected && styles.chipTextSelected]}
              >
                {`${r} km`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {phase === 'locating' || phase === 'loading' ? <LoadingSpinner /> : null}

      {phase === 'denied' || phase === 'unavailable' ? (
        <View style={styles.notice}>
          <Ionicons
            name="location-outline"
            size={32}
            color={Colors.textSecondary}
          />
          <Text style={styles.noticeText}>
            {phase === 'denied'
              ? 'Izin lokasi ditolak. Aktifkan izin lokasi untuk Blume agar faskes terdekat bisa dicari.'
              : 'Lokasi belum tersedia. Pastikan GPS aktif, lalu coba lagi.'}
          </Text>
          <Button title="Coba lagi" onPress={locate} />
          {phase === 'denied' ? (
            <Button
              title="Buka Pengaturan"
              variant="outline"
              onPress={() => Linking.openSettings().catch(() => undefined)}
            />
          ) : null}
        </View>
      ) : null}

      {phase === 'error' ? <Text style={styles.errorText}>{error}</Text> : null}

      {phase === 'ready' && items.length === 0 ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            {`Tidak ada faskes dalam ${radius} km. Coba perbesar radius. Cakupan data saat ini Jakarta dan Tangerang.`}
          </Text>
        </View>
      ) : null}

      {phase === 'ready'
        ? items.map(f => (
            <Card
              key={f.id}
              onPress={() => openRoute(f)}
              style={styles.facility}
            >
              <View style={styles.facilityIcon}>
                <Ionicons
                  name="medkit-outline"
                  size={20}
                  color={Colors.textOnSecondary}
                />
              </View>
              <View style={styles.facilityBody}>
                <Text style={styles.facilityName}>{f.name}</Text>
                <Text style={styles.facilityMeta}>
                  {`${f.city} · ${f.address}`}
                </Text>
              </View>
              <View style={styles.facilityRight}>
                <Text style={styles.distance}>{formatKm(f.distanceKm)}</Text>
                <Ionicons
                  name="navigate-outline"
                  size={18}
                  color={Colors.link}
                />
              </View>
            </Card>
          ))
        : null}

      <Text style={styles.footnote}>
        Data contoh untuk demo (Jakarta dan Tangerang). Jarak garis lurus dari
        posisimu.
      </Text>
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  lead: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    marginBottom: Spacing.md,
  },
  chips: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  chipSelected: {
    backgroundColor: Colors.primary,
  },
  chipText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textBody,
  },
  chipTextSelected: {
    color: Colors.textOnPrimary,
  },
  notice: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.md,
  },
  noticeText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing.sm,
  },
  errorText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
    marginVertical: Spacing.lg,
  },
  facility: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.sm + 2,
  },
  facilityIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
  },
  facilityBody: {
    flex: 1,
    gap: 2,
  },
  facilityName: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  facilityMeta: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  facilityRight: {
    alignItems: 'center',
    gap: 2,
  },
  distance: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: Colors.link,
  },
  footnote: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
});
