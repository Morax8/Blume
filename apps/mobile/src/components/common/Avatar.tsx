/**
 * Avatar bundar: foto bila ada, selain itu inisial nama di atas lingkaran sage.
 * `online` menambah titik status di pojok kanan bawah.
 *
 * @format
 */

import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Colors, FontFamily } from '../../utils/constants';

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
  online?: boolean;
}

/** "Budi Santoso" -> "BS", "budi" -> "B". */
export function initials(name: string): string {
  const parts = name
    .replace(/^(dr|drg)\.?\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return `${first}${last}`.toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  uri,
  size = 48,
  online = false,
}) => {
  const round = { width: size, height: size, borderRadius: size / 2 };
  const dot = Math.max(10, Math.round(size * 0.26));
  return (
    <View style={round}>
      {uri ? (
        <Image source={{ uri }} style={[styles.image, round]} />
      ) : (
        <View style={[styles.fallback, round]}>
          <Text style={[styles.initials, { fontSize: size * 0.36 }]}>
            {initials(name)}
          </Text>
        </View>
      )}
      {online ? (
        <View
          style={[
            styles.dot,
            { width: dot, height: dot, borderRadius: dot / 2 },
          ]}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  image: {
    backgroundColor: Colors.surfaceMuted,
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
  },
  initials: {
    fontFamily: FontFamily.bold,
    color: Colors.textOnSecondary,
  },
  dot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: Colors.card,
    backgroundColor: Colors.dotOnline,
  },
});
