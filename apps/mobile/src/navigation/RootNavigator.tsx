/**
 * Root navigator: switch antara Auth stack dan Main tabs
 * berdasarkan status login dari useAuthStore.
 *
 * @format
 */

import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AuthNavigator } from './AuthNavigator';
import { DoctorTabNavigator } from './DoctorTabNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import { useLiveNotifications } from '../hooks/useLiveNotifications';
import { NotificationCenterScreen } from '../screens/common/NotificationCenterScreen';
import { useAuthStore } from '../store/useAuthStore';
import { isDoctor } from '../types/user';
import type { RootStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  // Sesi lama tanpa role dianggap pasien.
  const doctor = useAuthStore(state => isDoctor(state.user));
  const token = useAuthStore(state =>
    state.isAuthenticated ? state.token : null,
  );
  // Socket + badge notifikasi hidup selama login.
  useLiveNotifications(token);

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated && doctor ? (
          <Stack.Screen name="Doctor" component={DoctorTabNavigator} />
        ) : isAuthenticated ? (
          <Stack.Screen name="Main" component={MainTabNavigator} />
        ) : (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        )}
        {isAuthenticated ? (
          <Stack.Screen
            name="NotificationCenter"
            component={NotificationCenterScreen}
          />
        ) : null}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
