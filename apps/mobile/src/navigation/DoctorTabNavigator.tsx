/**
 * Bottom tabs akun dokter: Jadwal, Chat, Profil (tanpa tombol Scan).
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { DoctorProfileScreen } from '../screens/doctor/DoctorProfileScreen';
import { DoctorScanDetailScreen } from '../screens/doctor/DoctorScanDetailScreen';
import { DoctorScheduleScreen } from '../screens/doctor/DoctorScheduleScreen';
import { Colors, FontSize, Spacing } from '../utils/constants';
import type {
  DoctorChatStackParamList,
  DoctorScheduleStackParamList,
  DoctorTabParamList,
} from '../types/navigation';

const Tab = createBottomTabNavigator<DoctorTabParamList>();
const ScheduleStack = createNativeStackNavigator<DoctorScheduleStackParamList>();
const ChatStack = createNativeStackNavigator<DoctorChatStackParamList>();

const TAB_ICONS: Record<keyof DoctorTabParamList, React.ComponentProps<typeof Ionicons>['name']> = {
  DoctorScheduleTab: 'calendar-outline',
  DoctorChatTab: 'chatbubbles-outline',
  DoctorProfileTab: 'person-outline',
};

function ScheduleStackNavigator(): React.JSX.Element {
  return (
    <ScheduleStack.Navigator screenOptions={{ headerShown: false }}>
      <ScheduleStack.Screen name="DoctorSchedule" component={DoctorScheduleScreen} />
      <ScheduleStack.Screen name="DoctorScanDetail" component={DoctorScanDetailScreen} />
    </ScheduleStack.Navigator>
  );
}

// Sementara (Task 8): daftar percakapan dibuat di Task 9.
function ChatPlaceholder(): React.JSX.Element {
  return (
    <View style={styles.placeholder}>
      <Text>Daftar percakapan</Text>
    </View>
  );
}

function ChatStackNavigator(): React.JSX.Element {
  return (
    <ChatStack.Navigator screenOptions={{ headerShown: false }}>
      <ChatStack.Screen name="DoctorChatList" component={ChatPlaceholder} />
      <ChatStack.Screen name="DoctorScanDetail" component={DoctorScanDetailScreen} />
    </ChatStack.Navigator>
  );
}

export const DoctorTabNavigator: React.FC = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: Colors.textLink,
      tabBarInactiveTintColor: Colors.textSecondary,
      tabBarLabelStyle: { fontSize: FontSize.xs, fontWeight: '600' },
      tabBarStyle: {
        paddingTop: Spacing.xs,
        backgroundColor: Colors.surface,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: Colors.border,
      },
      // eslint-disable-next-line react/no-unstable-nested-components
      tabBarIcon: ({ color, size }) => (
        <Ionicons name={TAB_ICONS[route.name]} size={size} color={color} />
      ),
    })}>
    <Tab.Screen name="DoctorScheduleTab" component={ScheduleStackNavigator} options={{ title: 'Jadwal' }} />
    <Tab.Screen name="DoctorChatTab" component={ChatStackNavigator} options={{ title: 'Chat' }} />
    <Tab.Screen name="DoctorProfileTab" component={DoctorProfileScreen} options={{ title: 'Profil' }} />
  </Tab.Navigator>
);

const styles = StyleSheet.create({
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
