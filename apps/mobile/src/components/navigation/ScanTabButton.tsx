/**
 * Tombol tab Scan di tengah navbar: lingkaran besar yang menonjol di atas bar
 * (gaya tombol QR Code Indomaret). Dipakai sebagai `tabBarButton` ScanTab.
 *
 * @format
 */

import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityState,
  type GestureResponderEvent,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, FontSize, Shadows } from '../../utils/constants';

interface ScanTabButtonProps {
  onPress?: (event: GestureResponderEvent) => void;
  accessibilityState?: AccessibilityState;
}

export const ScanTabButton: React.FC<ScanTabButtonProps> = ({ onPress, accessibilityState }) => {
  const selected = accessibilityState?.selected === true;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel="Scan"
      accessibilityState={accessibilityState}
      style={styles.container}>
      <View style={styles.circle}>
        <Ionicons name="scan-outline" size={30} color={Colors.white} />
      </View>
      <Text style={[styles.label, selected && styles.labelSelected]}>Scan</Text>
    </Pressable>
  );
};

const CIRCLE = 64;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    marginTop: -CIRCLE / 2,
    backgroundColor: Colors.successText,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: Colors.surface,
    ...Shadows.card,
  },
  label: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  labelSelected: {
    color: Colors.textLink,
  },
});
