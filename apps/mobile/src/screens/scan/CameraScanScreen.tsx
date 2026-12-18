/**
 * Layar kamera untuk scan kulit (react-native-vision-camera).
 * Setelah foto diambil, navigate ke ScanResult membawa imageUri.
 *
 * Catatan native: vision-camera butuh konfigurasi izin kamera
 * (Android: android.permission.CAMERA di AndroidManifest,
 *  iOS: NSCameraUsageDescription di Info.plist).
 *
 * @format
 */

import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  Camera,
  useCameraDevice,
  useCameraFormat,
  useCameraPermission,
} from 'react-native-vision-camera';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../components/common/Button';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { ScanStackParamList } from '../../types/navigation';

type Props = NativeStackScreenProps<ScanStackParamList, 'CameraScan'>;

export const CameraScanScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const device = useCameraDevice('back');
  // Model memakai input 320px; foto 1280px sudah lebih dari cukup dan jauh
  // lebih ringan di-upload daripada foto native 12–50 MP.
  const format = useCameraFormat(device, [
    { photoResolution: { width: 1280, height: 1280 } },
  ]);
  const { hasPermission, requestPermission } = useCameraPermission();
  const cameraRef = useRef<Camera>(null);
  const [capturing, setCapturing] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const supportsFlash = Boolean(device?.hasFlash || device?.hasTorch);
  const cameraActive = isFocused && appActive;

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      setAppActive(state === 'active');
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!cameraActive && flashOn) {
      setFlashOn(false);
    }
  }, [cameraActive, flashOn]);

  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission, requestPermission]);

  const handleCapture = async (): Promise<void> => {
    if (!cameraRef.current || capturing) {
      return;
    }
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePhoto({
        flash: flashOn && device?.hasFlash ? 'on' : 'off',
      });
      setFlashOn(false);
      navigation.navigate('ScanResult', { imageUri: `file://${photo.path}` });
    } catch {
      Alert.alert('Gagal', 'Tidak dapat mengambil foto. Coba lagi.');
    } finally {
      setCapturing(false);
    }
  };

  // Ambil foto dari galeri (Photo Picker Android 13+), lalu lanjut ke ScanResult.
  const handlePickFromGallery = async (): Promise<void> => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      maxWidth: 1280,
      maxHeight: 1280,
      quality: 0.8,
      selectionLimit: 1,
    });
    const uri = result.assets?.[0]?.uri;
    if (result.didCancel || !uri) {
      return;
    }
    navigation.navigate('ScanResult', { imageUri: uri });
  };

  // Belum ada izin kamera.
  if (!hasPermission) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <Ionicons name="camera-outline" size={48} color={Colors.textSecondary} />
        <Text style={styles.centeredTitle}>Izin Kamera Diperlukan</Text>
        <Text style={styles.centeredText}>
          Blume memerlukan kamera untuk memindai kulit.
        </Text>
        <Button
          title="Izinkan Kamera"
          onPress={requestPermission}
          style={styles.centeredButton}
        />
        <Button
          title="Kembali"
          variant="outline"
          onPress={() => navigation.goBack()}
        />
      </View>
    );
  }

  // Perangkat kamera tidak tersedia.
  if (!device) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <Ionicons name="videocam-off-outline" size={48} color={Colors.textSecondary} />
        <Text style={styles.centeredTitle}>Kamera Tidak Tersedia</Text>
        <Text style={styles.centeredText}>
          Perangkat ini tidak memiliki kamera belakang yang dapat digunakan.
        </Text>
        <Button
          title="Kembali"
          variant="outline"
          onPress={() => navigation.goBack()}
          style={styles.centeredButton}
        />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        format={format}
        isActive={cameraActive}
        photo={true}
        torch={cameraActive && flashOn && device?.hasTorch ? 'on' : 'off'}
        photoQualityBalance="balanced"
      />

      {/* Tombol back overlay */}
      <Pressable
        onPress={() => navigation.goBack()}
        hitSlop={12}
        style={[styles.backButton, { top: insets.top + Spacing.sm }]}>
        <Ionicons name="chevron-back" size={26} color={Colors.white} />
      </Pressable>

      {/* Panduan area scan */}
      <View style={styles.guideBox} pointerEvents="none">
        <Text style={styles.guideText}>Posisikan area kulit di dalam area</Text>
      </View>

      {/* Kontrol bawah */}
      <View
        style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <View style={styles.bottomRow}>
          {/* Tombol pilih foto dari galeri */}
          <Pressable
            onPress={handlePickFromGallery}
            hitSlop={8}
            style={styles.galleryButton}
            accessibilityLabel="Pilih foto dari galeri">
            <Ionicons name="images-outline" size={24} color={Colors.white} />
          </Pressable>

          <Pressable
            onPress={handleCapture}
            disabled={capturing}
            style={[styles.shutter, capturing && styles.shutterDisabled]}>
            <View style={styles.shutterInner} />
          </Pressable>

          {/* Tombol flash / senter kamera */}
          <Pressable
            onPress={() => setFlashOn(prev => !prev)}
            disabled={!supportsFlash}
            hitSlop={8}
            style={[
              styles.galleryButton,
              flashOn && styles.flashButtonActive,
              !supportsFlash && styles.shutterDisabled,
            ]}
            accessibilityLabel={flashOn ? 'Matikan flash' : 'Nyalakan flash'}
            accessibilityState={{ selected: flashOn }}>
            <Ionicons
              name={flashOn ? 'flash' : 'flash-off-outline'}
              size={24}
              color={Colors.white}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.black,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    backgroundColor: Colors.band,
  },
  centeredTitle: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.textOnBand,
    marginTop: Spacing.md,
  },
  centeredText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textOnBand,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
    maxWidth: 280,
  },
  centeredButton: {
    marginBottom: Spacing.md,
    minWidth: 200,
  },
  backButton: {
    position: 'absolute',
    left: Spacing.md,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  guideBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideText: {
    color: Colors.white,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    backgroundColor: Colors.overlay,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Spacing.sm,
    overflow: 'hidden',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xl,
  },
  galleryButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.overlayLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flashButtonActive: {
    backgroundColor: Colors.primary,
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: Colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.white,
  },
  shutterDisabled: {
    opacity: 0.5,
  },
});
