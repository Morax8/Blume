/**
 * Kartu hero di Home: ajakan scan kulit dengan AI.
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Button } from '../common/Button';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';

interface HomeHeroCardProps {
  onScan: () => void;
}

export const HomeHeroCard: React.FC<HomeHeroCardProps> = ({ onScan }) => (
  <View style={styles.card}>
    <View style={styles.leaf} pointerEvents="none">
      <Ionicons name="leaf-outline" size={160} color={Colors.textOnHero} />
    </View>

    <Text style={styles.title}>Cek kondisi kulitmu dengan AI</Text>
    <Text style={styles.subtitle}>
      Ambil atau unggah foto untuk analisis awal beserta tingkat keyakinannya.
    </Text>

    <Button title="Scan Sekarang" variant="secondary" onPress={onScan} style={styles.button} />

    <View style={styles.noteRow}>
      <Ionicons name="information-circle-outline" size={16} color={Colors.textOnHeroMuted} />
      <Text style={styles.note}>Skrining awal, bukan diagnosis</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.hero,
    borderRadius: 24,
    padding: Spacing.lg,
    overflow: 'hidden',
  },
  leaf: {
    position: 'absolute',
    right: -24,
    bottom: -32,
    opacity: 0.1,
  },
  title: {
    fontSize: FontSize.xl,
    lineHeight: 32,
    fontFamily: FontFamily.bold,
    color: Colors.textOnHero,
    maxWidth: 260,
  },
  subtitle: {
    fontSize: FontSize.sm,
    lineHeight: 20,
    fontFamily: FontFamily.regular,
    color: Colors.textOnHeroMuted,
    marginTop: Spacing.sm,
    maxWidth: 260,
  },
  button: {
    alignSelf: 'flex-start',
    marginTop: Spacing.md,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.md,
  },
  note: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.textOnHeroMuted,
  },
});
