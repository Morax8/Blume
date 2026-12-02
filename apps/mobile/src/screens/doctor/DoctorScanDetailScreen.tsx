/**
 * Detail scan yang dilampirkan pasien ke booking (hanya baca, untuk dokter).
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../components/common/Card';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { doctorPortalService } from '../../services/doctorPortalService';
import { pesanError } from '../../utils/apiError';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatConfidence, formatDate } from '../../utils/formatters';
import type { DetectionResult } from '../../types/detection';

/** Dipakai di stack Jadwal dan Chat dokter (param sama). */
interface Props {
  navigation: { goBack: () => void };
  route: { params: { appointmentId: string } };
}

export const DoctorScanDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { appointmentId } = route.params;
  const [scan, setScan] = useState<DetectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    doctorPortalService
      .getDetection(appointmentId)
      .then((data) => {
        if (!cancelled) {
          setScan(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(`Gagal memuat scan. ${pesanError(err)}`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appointmentId]);

  return (
    <SubScreen title="Hasil Scan Pasien" onBack={() => navigation.goBack()}>
      {!scan && !error ? <LoadingSpinner /> : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {scan ? (
        <View style={styles.content}>
          <Image source={{ uri: scan.imageUrl }} style={styles.image} />
          <Card style={styles.card}>
            <Text style={styles.name}>{scan.diseaseName}</Text>
            <Text style={styles.confidence}>
              Keyakinan model {formatConfidence(scan.confidence)}
            </Text>
            <Text style={styles.date}>Discan {formatDate(scan.createdAt)}</Text>
            {scan.description ? <Text style={styles.body}>{scan.description}</Text> : null}
          </Card>
          {scan.recommendations && scan.recommendations.length > 0 ? (
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Rekomendasi untuk pasien</Text>
              {scan.recommendations.map((rec) => (
                <Text key={rec} style={styles.body}>
                  • {rec}
                </Text>
              ))}
            </Card>
          ) : null}
          <Text style={styles.disclaimer}>
            Hasil AI adalah skrining awal, bukan diagnosis.
          </Text>
        </View>
      ) : null}
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  card: {
    gap: Spacing.xs,
  },
  name: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  confidence: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textLink,
  },
  date: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  sectionTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textSecondary,
  },
  body: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
  },
  disclaimer: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  errorText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
    marginVertical: Spacing.lg,
  },
});
