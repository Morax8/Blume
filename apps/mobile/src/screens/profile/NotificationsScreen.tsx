/**
 * Notifikasi: toggle preferensi yang disimpan di perangkat.
 * Notifikasi push belum aktif; layar ini hanya menyimpan pilihan pengguna.
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../../components/common/Card';
import { SubScreen } from '../../components/common/SubScreen';
import {
  DEFAULT_PREFS,
  loadNotificationPrefs,
  saveNotificationPrefs,
  type NotificationPrefs,
} from '../../store/notificationPrefs';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { ProfileStackParamList } from '../../types/navigation';

const OPTIONS: Array<{ key: keyof NotificationPrefs; label: string }> = [
  { key: 'scanReminder', label: 'Pengingat scan berkala' },
  { key: 'consultationInfo', label: 'Info konsultasi' },
  { key: 'skinTips', label: 'Tips perawatan kulit' },
];

export const NotificationsScreen: React.FC<
  NativeStackScreenProps<ProfileStackParamList, 'Notifications'>
> = ({ navigation }) => {
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    let cancelled = false;
    loadNotificationPrefs().then((loaded) => {
      if (!cancelled) {
        setPrefs(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = (key: keyof NotificationPrefs, value: boolean): void => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    saveNotificationPrefs(next);
  };

  return (
    <SubScreen title="Notifikasi" onBack={() => navigation.goBack()}>
      <Card style={styles.card}>
        {OPTIONS.map((option, index) => (
          <View key={option.key}>
            <View style={styles.row}>
              <Text style={styles.label}>{option.label}</Text>
              <Switch
                testID={`switch-${option.key}`}
                value={prefs[option.key]}
                onValueChange={(value) => toggle(option.key, value)}
                trackColor={{ false: Colors.border, true: Colors.primary }}
                thumbColor={Colors.white}
              />
            </View>
            {index < OPTIONS.length - 1 ? <View style={styles.divider} /> : null}
          </View>
        ))}
      </Card>

      <Text style={styles.info}>
        Pengaturan ini tersimpan di perangkat. Notifikasi push belum aktif.
      </Text>
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  label: {
    flex: 1,
    fontSize: FontSize.md,
    fontFamily: FontFamily.regular,
    color: Colors.text,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.borderDivider,
  },
  info: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
