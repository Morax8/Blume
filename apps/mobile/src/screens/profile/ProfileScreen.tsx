/**
 * Profil user: data akun, menu pengaturan, dan logout.
 *
 * @format
 */

import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Card } from '../../components/common/Card';
import { ProfileStats } from '../../components/profile/ProfileStats';
import { detectionService } from '../../services/detectionService';
import {
  DEFAULT_PREFS,
  loadNotificationPrefs,
  saveNotificationPrefs,
  type NotificationPrefs,
} from '../../store/notificationPrefs';
import { useAuthStore } from '../../store/useAuthStore';
import { computeScanStats, type ScanStats } from '../../utils/scanStats';
import {
  APP_VERSION,
  Colors,
  FontFamily,
  FontSize,
  Spacing,
  BorderRadius,
} from '../../utils/constants';
import type { MainTabParamList, ProfileStackParamList } from '../../types/navigation';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface MenuItem {
  icon: IconName;
  label: string;
  subtitle: string;
  onPress: () => void;
  /** Saklar di ujung kanan (alih-alih panah). */
  toggle?: { value: boolean; onChange: (value: boolean) => void; testID: string };
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

type Props = CompositeScreenProps<
  NativeStackScreenProps<ProfileStackParamList, 'Profile'>,
  BottomTabScreenProps<MainTabParamList>
>;

export const ProfileScreen: React.FC<Props> = ({ navigation }) => {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const insets = useSafeAreaInsets();

  const [stats, setStats] = useState<ScanStats | null>(null);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);

  // Statistik hanya pelengkap: bila riwayat gagal dimuat, tampil "-".
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      detectionService
        .getHistory()
        .then((items) => {
          if (!cancelled) {
            setStats(computeScanStats(items));
          }
        })
        .catch(() => {
          if (!cancelled) {
            setStats(null);
          }
        });
      loadNotificationPrefs().then((loaded) => {
        if (!cancelled) {
          setPrefs(loaded);
        }
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const toggleReminder = (value: boolean): void => {
    const next = { ...prefs, scanReminder: value };
    setPrefs(next);
    saveNotificationPrefs(next);
  };

  const groups: MenuGroup[] = [
    {
      title: 'AKUN',
      items: [
        {
          icon: 'person-outline',
          label: 'Edit Profil',
          subtitle: 'Nama, nomor telepon, foto',
          onPress: () => navigation.navigate('EditProfile'),
        },
        {
          icon: 'medkit-outline',
          label: 'Dokter Konsultasi',
          subtitle: 'Lihat dokter dan mulai chat',
          onPress: () => navigation.navigate('ConsultationTab', { screen: 'DoctorList' }),
        },
      ],
    },
    {
      title: 'PENGINGAT',
      items: [
        {
          icon: 'notifications-outline',
          label: 'Notifikasi',
          subtitle: 'Pengingat scan berkala',
          onPress: () => navigation.navigate('Notifications'),
          toggle: {
            value: prefs.scanReminder,
            onChange: toggleReminder,
            testID: 'switch-scanReminder',
          },
        },
      ],
    },
    {
      title: 'DUKUNGAN & PRIVASI',
      items: [
        {
          icon: 'shield-checkmark-outline',
          label: 'Privasi & Keamanan',
          subtitle: 'Password dan data akun',
          onPress: () => navigation.navigate('PrivacySecurity'),
        },
        {
          icon: 'help-circle-outline',
          label: 'Bantuan',
          subtitle: 'Pertanyaan yang sering diajukan',
          onPress: () => navigation.navigate('Help'),
        },
        {
          icon: 'information-circle-outline',
          label: 'Tentang Blume',
          subtitle: 'Versi dan info model',
          onPress: () => navigation.navigate('About'),
        },
      ],
    },
  ];

  const handleLogout = (): void => {
    Alert.alert('Keluar', 'Yakin ingin keluar dari akun ini?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Judul di atas latar hijau */}
      <View style={styles.titleWrap}>
        <Text style={styles.title}>Profil</Text>
      </View>

      {/* Sheet putih: identitas + menu + logout */}
      <ScrollView
        style={styles.sheet}
        contentContainerStyle={[
          styles.sheetContent,
          { paddingBottom: insets.bottom + Spacing.xl },
        ]}>
        <Card style={styles.identityCard}>
          <View style={styles.avatarRing}>
            {user?.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Text style={styles.avatarInitial}>
                  {(user?.name ?? 'B').charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.userName}>{user?.name ?? 'Sahabat Sehat'}</Text>
          <Text style={styles.userEmail}>{user?.email ?? '-'}</Text>
          <Pressable
            style={styles.editButton}
            onPress={() => navigation.navigate('EditProfile')}>
            <Ionicons name="create-outline" size={16} color={Colors.text} />
            <Text style={styles.editButtonText}>Edit Profil</Text>
          </Pressable>
        </Card>

        <ProfileStats stats={stats} />

        {groups.map((group) => (
          <View key={group.title} style={styles.group}>
            <Text style={styles.groupTitle}>{group.title}</Text>
            <Card style={styles.menuCard}>
              {group.items.map((item, index) => (
                <View key={item.label}>
                  <Pressable style={styles.menuRow} onPress={item.onPress}>
                    <View style={styles.menuIcon}>
                      <Ionicons name={item.icon} size={18} color={Colors.successText} />
                    </View>
                    <View style={styles.menuText}>
                      <Text style={styles.menuLabel}>{item.label}</Text>
                      <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
                    </View>
                    {item.toggle ? (
                      <Switch
                        testID={item.toggle.testID}
                        value={item.toggle.value}
                        onValueChange={item.toggle.onChange}
                        trackColor={{ false: Colors.border, true: Colors.successText }}
                        thumbColor={Colors.white}
                      />
                    ) : (
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={Colors.textSecondary}
                      />
                    )}
                  </Pressable>
                  {index < group.items.length - 1 ? <View style={styles.divider} /> : null}
                </View>
              ))}
            </Card>
          </View>
        ))}

        <Pressable style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={18} color={Colors.error} />
          <Text style={styles.logoutText}>Keluar</Text>
        </Pressable>

        <Text style={styles.versionText}>Blume v{APP_VERSION}</Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  titleWrap: {
    position: 'absolute',
    top: 45,
    left: 31,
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
  },
  sheetContent: {
    paddingHorizontal: 24,
    paddingVertical: 24,
    flexGrow: 1,
    gap: 20,
  },
  identityCard: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
  avatarRing: {
    padding: 4,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: Colors.primaryLight,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  avatarPlaceholder: {
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: FontSize.xl,
    fontFamily: FontFamily.extraBold,
    color: Colors.text,
  },
  userName: {
    fontSize: FontSize.xl,
    fontFamily: FontFamily.extraBold,
    color: Colors.text,
    marginTop: Spacing.md,
  },
  userEmail: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    marginTop: 2,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.sheet,
    backgroundColor: Colors.surfaceMuted,
  },
  editButtonText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  group: {
    gap: Spacing.sm,
  },
  groupTitle: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    letterSpacing: 0.5,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs,
  },
  menuCard: {
    paddingVertical: Spacing.xs,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm + 2,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  menuLabel: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  menuSubtitle: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.borderDivider,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  logoutText: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.error,
  },
  versionText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
