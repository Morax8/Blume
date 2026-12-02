/**
 * Edit Profil: nama, telepon, dan foto profil. Email hanya ditampilkan.
 *
 * @format
 */

import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SubScreen } from '../../components/common/SubScreen';
import { authService } from '../../services/authService';
import { useAuthStore } from '../../store/useAuthStore';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { validateName, validatePhone } from '../../utils/validators';
import type { ProfileStackParamList } from '../../types/navigation';

export const EditProfileScreen: React.FC<
  NativeStackScreenProps<ProfileStackParamList, 'EditProfile'>
> = ({ navigation }) => {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | undefined>();
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const textChanged =
    name !== (user?.name ?? '') || phone !== (user?.phone ?? '');
  const changed = textChanged || pickedUri !== null;
  const avatarUri = pickedUri ?? user?.avatarUrl ?? null;

  const handlePickPhoto = async (): Promise<void> => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      quality: 0.9,
      selectionLimit: 1,
    });
    const uri = result.assets?.[0]?.uri;
    if (!result.didCancel && uri) {
      setPickedUri(uri);
    }
  };

  const handleSave = async (): Promise<void> => {
    const nameMsg = validateName(name);
    const phoneMsg = validatePhone(phone);
    setNameError(nameMsg ?? undefined);
    setPhoneError(phoneMsg ?? undefined);
    setError(null);
    if (nameMsg || phoneMsg) {
      return;
    }

    setSaving(true);
    try {
      if (textChanged) {
        const updated = await authService.updateProfile({
          name: name.trim(),
          phone: phone.trim(),
        });
        setUser(updated);
      }
      if (pickedUri) {
        const updated = await authService.uploadAvatar(pickedUri);
        setUser(updated);
      }
      navigation.goBack();
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SubScreen title="Edit Profil" onBack={() => navigation.goBack()}>
      <View style={styles.avatarWrap}>
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Text style={styles.avatarInitial}>
              {(user?.name ?? 'B').charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <Pressable onPress={handlePickPhoto} hitSlop={8}>
          <Text style={styles.changePhoto}>Ganti foto</Text>
        </Pressable>
      </View>

      <Input
        testID="edit-name"
        label="Nama"
        value={name}
        onChangeText={setName}
        error={nameError}
        autoCapitalize="words"
      />
      <Input
        testID="edit-phone"
        label="Nomor telepon"
        value={phone}
        onChangeText={setPhone}
        error={phoneError}
        keyboardType="phone-pad"
        placeholder="Opsional"
      />
      <Input
        label="Email"
        value={user?.email ?? ''}
        editable={false}
        style={styles.readOnly}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        title="Simpan"
        onPress={handleSave}
        loading={saving}
        disabled={!changed}
      />
    </SubScreen>
  );
};

const styles = StyleSheet.create({
  avatarWrap: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  avatarPlaceholder: {
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: FontSize.xxl,
    fontFamily: FontFamily.extraBold,
    color: Colors.text,
  },
  changePhoto: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textLink,
    marginTop: Spacing.sm,
  },
  readOnly: {
    opacity: 0.6,
  },
  error: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.severityModerateText,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
});
