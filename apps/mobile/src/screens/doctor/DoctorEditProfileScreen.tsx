/**
 * Edit profil dokter: foto, tarif, rumah sakit, dan bio (dilihat pasien).
 * Nama dan rating tidak bisa diubah sendiri.
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SubScreen } from '../../components/common/SubScreen';
import { doctorPortalService, type DoctorMePayload } from '../../services/doctorPortalService';
import { doctorService } from '../../services/doctorService';
import { useAuthStore } from '../../store/useAuthStore';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { Doctor } from '../../types/user';
import type { DoctorProfileStackParamList } from '../../types/navigation';

const BIO_MAX = 300;

export const DoctorEditProfileScreen: React.FC<
  NativeStackScreenProps<DoctorProfileStackParamList, 'DoctorEditProfile'>
> = ({ navigation }) => {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [price, setPrice] = useState('');
  const [hospital, setHospital] = useState('');
  const [bio, setBio] = useState('');
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
          setPrice(typeof data.price === 'number' ? String(data.price) : '');
          setHospital(data.hospital ?? '');
          setBio(data.bio ?? '');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(pesanError(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user?.doctorId]);

  const bioTooLong = bio.length > BIO_MAX;

  const changes = (): DoctorMePayload => {
    if (!doctor) {
      return {};
    }
    const payload: DoctorMePayload = {};
    const initialPrice = typeof doctor.price === 'number' ? String(doctor.price) : '';
    if (price.trim() !== initialPrice) {
      payload.price = Number(price.trim());
    }
    if (hospital.trim() !== (doctor.hospital ?? '')) {
      payload.hospital = hospital.trim();
    }
    if (bio.trim() !== (doctor.bio ?? '')) {
      payload.bio = bio.trim();
    }
    return payload;
  };

  const payload = changes();
  const changed = Object.keys(payload).length > 0 || pickedUri !== null;

  const handlePickPhoto = async (): Promise<void> => {
    const result = await launchImageLibrary({ mediaType: 'photo', quality: 0.9, selectionLimit: 1 });
    const uri = result.assets?.[0]?.uri;
    if (!result.didCancel && uri) {
      setPickedUri(uri);
    }
  };

  const handleSave = async (): Promise<void> => {
    if ('price' in payload && !/^\d+$/.test(price.trim())) {
      setError('Tarif harus berupa angka');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (Object.keys(payload).length > 0) {
        await doctorPortalService.updateMe(payload);
      }
      if (pickedUri) {
        const updated = await doctorPortalService.uploadAvatar(pickedUri);
        if (user) {
          setUser({ ...user, avatarUrl: updated.avatarUrl ?? undefined });
        }
      }
      navigation.goBack();
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setSaving(false);
    }
  };

  if (!doctor && !error) {
    return (
      <SubScreen title="Edit Profil" onBack={() => navigation.goBack()}>
        <LoadingSpinner />
      </SubScreen>
    );
  }

  const avatarUri = pickedUri ?? doctor?.avatarUrl ?? null;

  return (
    <SubScreen title="Edit Profil" onBack={() => navigation.goBack()}>
      <View style={styles.avatarWrap}>
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Ionicons name="medkit-outline" size={36} color={Colors.link} />
          </View>
        )}
        <Pressable onPress={handlePickPhoto} hitSlop={8}>
          <Text style={styles.changePhoto}>Ganti foto</Text>
        </Pressable>
        <Text style={styles.name}>{doctor?.name ?? user?.name}</Text>
      </View>

      <Input
        testID="doctor-price"
        label="Tarif konsultasi (Rp)"
        value={price}
        onChangeText={setPrice}
        keyboardType="number-pad"
      />
      <Input
        testID="doctor-hospital"
        label="Rumah sakit / klinik"
        value={hospital}
        onChangeText={setHospital}
        maxLength={190}
      />
      <Input
        testID="doctor-bio"
        label="Bio singkat"
        value={bio}
        onChangeText={setBio}
        multiline
        placeholder="Misalnya fokus penanganan jerawat dan eksim"
        error={bioTooLong ? 'Bio maksimal 300 karakter' : undefined}
      />
      <Text style={styles.counter}>
        {bio.length}/{BIO_MAX}
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        title="Simpan"
        onPress={handleSave}
        loading={saving}
        disabled={!changed || bioTooLong}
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
  changePhoto: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.link,
    marginTop: Spacing.sm,
  },
  name: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
    marginTop: Spacing.sm,
  },
  counter: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    textAlign: 'right',
    marginTop: -Spacing.sm,
    marginBottom: Spacing.md,
  },
  error: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
});
