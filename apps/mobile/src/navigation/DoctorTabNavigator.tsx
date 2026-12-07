/**
 * Bottom tabs akun dokter: Jadwal, Chat, Profil (tanpa tombol Scan).
 *
 * @format
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ChatRoomScreen } from '../screens/consultation/ChatRoomScreen';
import { DoctorAppointmentDetailScreen } from '../screens/doctor/DoctorAppointmentDetailScreen';
import { DoctorAboutScreen } from '../screens/doctor/DoctorAboutScreen';
import { DoctorChatListScreen } from '../screens/doctor/DoctorChatListScreen';
import { DoctorEditProfileScreen } from '../screens/doctor/DoctorEditProfileScreen';
import { DoctorPracticeScheduleScreen } from '../screens/doctor/DoctorPracticeScheduleScreen';
import { DoctorHelpScreen } from '../screens/doctor/DoctorHelpScreen';
import { DoctorPrivacyScreen } from '../screens/doctor/DoctorPrivacyScreen';
import { DoctorProfileScreen } from '../screens/doctor/DoctorProfileScreen';
import { DoctorScanDetailScreen } from '../screens/doctor/DoctorScanDetailScreen';
import { DoctorScheduleScreen } from '../screens/doctor/DoctorScheduleScreen';
import { isTabBarHidden } from './tabBarVisibility';
import { Colors, FontSize, Spacing } from '../utils/constants';
import type {
  DoctorChatStackParamList,
  DoctorProfileStackParamList,
  DoctorScheduleStackParamList,
  DoctorTabParamList,
} from '../types/navigation';

const Tab = createBottomTabNavigator<DoctorTabParamList>();
const ScheduleStack =
  createNativeStackNavigator<DoctorScheduleStackParamList>();
const ChatStack = createNativeStackNavigator<DoctorChatStackParamList>();
const ProfileStack = createNativeStackNavigator<DoctorProfileStackParamList>();

const TAB_ICONS: Record<
  keyof DoctorTabParamList,
  React.ComponentProps<typeof Ionicons>['name']
> = {
  DoctorScheduleTab: 'calendar-outline',
  DoctorChatTab: 'chatbubbles-outline',
  DoctorProfileTab: 'person-outline',
};

function ScheduleStackNavigator(): React.JSX.Element {
  return (
    <ScheduleStack.Navigator screenOptions={{ headerShown: false }}>
      <ScheduleStack.Screen
        name="DoctorSchedule"
        component={DoctorScheduleScreen}
      />
      <ScheduleStack.Screen
        name="DoctorAppointmentDetail"
        component={DoctorAppointmentDetailScreen}
      />
      <ScheduleStack.Screen
        name="DoctorScanDetail"
        component={DoctorScanDetailScreen}
      />
      <ScheduleStack.Screen name="DoctorChatRoom" component={ChatRoomScreen} />
      <ScheduleStack.Screen
        name="DoctorPracticeSchedule"
        component={DoctorPracticeScheduleScreen}
      />
    </ScheduleStack.Navigator>
  );
}

function ChatStackNavigator(): React.JSX.Element {
  return (
    <ChatStack.Navigator screenOptions={{ headerShown: false }}>
      <ChatStack.Screen
        name="DoctorChatList"
        component={DoctorChatListScreen}
      />
      <ChatStack.Screen name="DoctorChatRoom" component={ChatRoomScreen} />
      <ChatStack.Screen
        name="DoctorScanDetail"
        component={DoctorScanDetailScreen}
      />
      <ChatStack.Screen
        name="DoctorAppointmentDetail"
        component={DoctorAppointmentDetailScreen as React.ComponentType<object>}
      />
    </ChatStack.Navigator>
  );
}

function ProfileStackNavigator(): React.JSX.Element {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen
        name="DoctorProfile"
        component={DoctorProfileScreen}
      />
      <ProfileStack.Screen
        name="DoctorEditProfile"
        component={DoctorEditProfileScreen}
      />
      <ProfileStack.Screen
        name="DoctorPrivacy"
        component={DoctorPrivacyScreen}
      />
      <ProfileStack.Screen name="DoctorHelp" component={DoctorHelpScreen} />
      <ProfileStack.Screen name="DoctorAbout" component={DoctorAboutScreen} />
    </ProfileStack.Navigator>
  );
}

export const DoctorTabNavigator: React.FC = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: Colors.tabActive,
      tabBarInactiveTintColor: Colors.tabInactive,
      tabBarLabelStyle: { fontSize: FontSize.xs, fontWeight: '600' },
      tabBarStyle: isTabBarHidden(route)
        ? { display: 'none' }
        : {
            paddingTop: Spacing.xs,
            backgroundColor: Colors.card,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: Colors.border,
          },
      // eslint-disable-next-line react/no-unstable-nested-components
      tabBarIcon: ({ color, size }) => (
        <Ionicons name={TAB_ICONS[route.name]} size={size} color={color} />
      ),
    })}
  >
    <Tab.Screen
      name="DoctorScheduleTab"
      component={ScheduleStackNavigator}
      options={{ title: 'Jadwal' }}
    />
    <Tab.Screen
      name="DoctorChatTab"
      component={ChatStackNavigator}
      options={{ title: 'Chat' }}
    />
    <Tab.Screen
      name="DoctorProfileTab"
      component={ProfileStackNavigator}
      options={{ title: 'Profil' }}
    />
  </Tab.Navigator>
);
