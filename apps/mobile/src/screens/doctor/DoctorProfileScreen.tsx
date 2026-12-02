/**
 * Profil dokter: data dari profil dokter (read-only), saklar online, keluar.
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Card } from '../../components/common/Card';
import { SubScreen } from '../../components/common/SubScreen';
import { doctorPortalService } from '../../services/doctorPortalService';
import { doctorService } from '../../services/doctorService';
import { useAuthStore } from '../../store/useAuthStore';
import { pesanError } from '../../utils/apiError';
import { APP_VERSION, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { Doctor } from '../../types/user';

export const DoctorProfileScreen: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [online, setOnline] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.doctorId) {
      return;
    }
    let cancelled = false;
    doctorService
      .getDoctorById(user.doctorId)
      .then((data) => {
        if (!cancelled) {
          setDoctor(data);
          setOnline(data.isOnline === true);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user?.doctorId]);

  const toggleOnline = async (value: boolean): Promise<void> => {
    const previous = online;
    setOnline(value);
    setSaving(true);
    try {
      await doctorPortalService.setOnline(value);
    } catch (err) {
      setOnline(previous);
      Alert.alert('Status online', pesanError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = (): void => {
    Alert.alert('Keluar', 'Yakin ingin keluar dari akun ini?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const name = doctor?.name ?? user?.name ?? 'Dokter';
  const avatarUrl = doctor?.avatarUrl ?? user?.avatarUrl;

  return (
    <SubScreen title="Profil">
      <Card style={styles.identity}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Ionicons name="medkit-outline" size={36} color={Colors.successText} />
          </View>
        )}
        <Text style={styles.name}>{name}</Text>
        {doctor?.specialization ? (
          <Text style={styles.meta}>{doctor.specialization}</Text>
        ) : null}
        {doctor?.hospital ? <Text style={styles.meta}>{doctor.hospital}</Text> : null}
        <Text style={styles.email}>{user?.email ?? '-'}</Text>
      </Card>

      <Card style={styles.row}>
        <View style={styles.rowText}>
          <Text style={styles.rowLabel}>Online</Text>
          <Text style={styles.rowSubtitle}>Terlihat pasien di daftar dokter</Text>
        </View>
        <Switch
          testID="switch-online"
          value={online}
          disabled={saving || !doctor}
          onValueChange={toggleOnline}
          trackColor={{ false: Colors.border, true: Colors.successText }}
          thumbColor={Colors.white}
        />
      </Card>

      <Pressable style={styles.logoutButton} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={18} color={Colors.error} />
        <Text style={styles.logoutText}>Keluar</Text>
      </Pressable>
      <Text style={styles.version}>Blume v{APP_VERSION}</Text>
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  identity: {
    alignItems: 'center',
    gap: 2,
    paddingVertical: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    marginBottom: Spacing.sm,
  },
  avatarPlaceholder: {
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.extraBold,
    color: Colors.text,
    textAlign: 'center',
  },
  meta: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    textAlign: 'center',
  },
  email: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  rowSubtitle: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    marginTop: Spacing.lg,
  },
  logoutText: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.error,
  },
  version: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
