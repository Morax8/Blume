/**
 * Form ganti password (dipakai pasien di Privasi & Keamanan dan dokter di Profil).
 *
 * @format
 */

import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { authService } from '../../services/authService';
import { pesanError } from '../../utils/apiError';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { validateChangePassword } from '../../utils/validators';

export const ChangePasswordForm: React.FC = () => {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleChangePassword = async (): Promise<void> => {
    setDone(false);
    const message = validateChangePassword(current, next, confirm);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await authService.changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setDone(true);
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Input
        testID="pw-current"
        label="Password lama"
        value={current}
        onChangeText={setCurrent}
        secureTextEntry
      />
      <Input
        testID="pw-new"
        label="Password baru"
        value={next}
        onChangeText={setNext}
        secureTextEntry
      />
      <Input
        testID="pw-confirm"
        label="Ulangi password baru"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {done ? <Text style={styles.success}>Password berhasil diganti</Text> : null}
      <Button title="Ganti password" onPress={handleChangePassword} loading={busy} />
    </>
  );
};

const styles = StyleSheet.create({
  error: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    marginBottom: Spacing.md,
  },
  success: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.link,
    marginBottom: Spacing.md,
  },
});
