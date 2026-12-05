/**
 * Ganti password akun dokter (Profil dokter -> Ganti password).
 *
 * @format
 */

import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card } from '../../components/common/Card';
import { SubScreen } from '../../components/common/SubScreen';
import { ChangePasswordForm } from '../../components/profile/ChangePasswordForm';
import { Spacing } from '../../utils/constants';
import type { DoctorProfileStackParamList } from '../../types/navigation';

export const DoctorChangePasswordScreen: React.FC<
  NativeStackScreenProps<DoctorProfileStackParamList, 'DoctorChangePassword'>
> = ({ navigation }) => (
  <SubScreen title="Ganti Password" onBack={() => navigation.goBack()}>
    <Card style={{ padding: Spacing.md }}>
      <ChangePasswordForm />
    </Card>
  </SubScreen>
);
