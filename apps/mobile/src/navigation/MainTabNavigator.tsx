/**
 * Bottom tabs utama: Home, Scan, Konsultasi, Profil.
 * Tiap tab menampung nested stack agar tiap section punya alur sendiri
 * (mis. Home -> HistoryDetail, Scan -> CameraScan -> ScanResult).
 *
 * @format
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import {
  createBottomTabNavigator,
  type BottomTabBarButtonProps,
} from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ScanTabButton } from '../components/navigation/ScanTabButton';
import { FacilitiesScreen } from '../screens/home/FacilitiesScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { HistoryDetailScreen } from '../screens/home/HistoryDetailScreen';
import { CameraScanScreen } from '../screens/scan/CameraScanScreen';
import { ScanResultScreen } from '../screens/scan/ScanResultScreen';
import { BookingScreen } from '../screens/consultation/BookingScreen';
import { AppointmentDetailScreen } from '../screens/consultation/AppointmentDetailScreen';
import { MyAppointmentsScreen } from '../screens/consultation/MyAppointmentsScreen';
import { DoctorListScreen } from '../screens/consultation/DoctorListScreen';
import { ChatRoomScreen } from '../screens/consultation/ChatRoomScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { EditProfileScreen } from '../screens/profile/EditProfileScreen';
import { NotificationsScreen } from '../screens/profile/NotificationsScreen';
import { PrivacySecurityScreen } from '../screens/profile/PrivacySecurityScreen';
import { AboutScreen } from '../screens/profile/AboutScreen';
import { HelpScreen } from '../screens/profile/HelpScreen';
import { isTabBarHidden } from './tabBarVisibility';
import { Colors, FontSize, Spacing } from '../utils/constants';
import type {
  ConsultationStackParamList,
  HomeStackParamList,
  MainTabParamList,
  MainTabRouteName,
  ProfileStackParamList,
  ScanStackParamList,
  ScheduleStackParamList,
} from '../types/navigation';

const Tab = createBottomTabNavigator<MainTabParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const ScanStack = createNativeStackNavigator<ScanStackParamList>();
const ConsultationStack =
  createNativeStackNavigator<ConsultationStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();
const ScheduleStack = createNativeStackNavigator<ScheduleStackParamList>();

const TAB_ICONS: Record<
  MainTabRouteName,
  React.ComponentProps<typeof Ionicons>['name']
> = {
  HomeTab: 'home-outline',
  ScanTab: 'camera-outline',
  ConsultationTab: 'chatbubble-ellipses-outline',
  ScheduleTab: 'calendar-outline',
  ProfileTab: 'person-outline',
};

function HomeStackNavigator(): React.JSX.Element {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="Home" component={HomeScreen} />
      <HomeStack.Screen name="HistoryDetail" component={HistoryDetailScreen} />
      <HomeStack.Screen name="Facilities" component={FacilitiesScreen} />
    </HomeStack.Navigator>
  );
}

function ScanStackNavigator(): React.JSX.Element {
  return (
    <ScanStack.Navigator screenOptions={{ headerShown: false }}>
      <ScanStack.Screen name="CameraScan" component={CameraScanScreen} />
      <ScanStack.Screen name="ScanResult" component={ScanResultScreen} />
    </ScanStack.Navigator>
  );
}

function ConsultationStackNavigator(): React.JSX.Element {
  return (
    <ConsultationStack.Navigator screenOptions={{ headerShown: false }}>
      <ConsultationStack.Screen
        name="DoctorList"
        component={DoctorListScreen}
      />
      <ConsultationStack.Screen name="Booking" component={BookingScreen} />
    </ConsultationStack.Navigator>
  );
}

function ScheduleStackNavigator(): React.JSX.Element {
  return (
    <ScheduleStack.Navigator screenOptions={{ headerShown: false }}>
      <ScheduleStack.Screen
        name="MyAppointments"
        component={MyAppointmentsScreen}
      />
      <ScheduleStack.Screen name="ChatRoom" component={ChatRoomScreen} />
      <ScheduleStack.Screen
        name="AppointmentDetail"
        component={AppointmentDetailScreen}
      />
    </ScheduleStack.Navigator>
  );
}

function ProfileStackNavigator(): React.JSX.Element {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="Profile" component={ProfileScreen} />
      <ProfileStack.Screen name="EditProfile" component={EditProfileScreen} />
      <ProfileStack.Screen
        name="Notifications"
        component={NotificationsScreen}
      />
      <ProfileStack.Screen
        name="PrivacySecurity"
        component={PrivacySecurityScreen}
      />
      <ProfileStack.Screen name="Help" component={HelpScreen} />
      <ProfileStack.Screen name="About" component={AboutScreen} />
    </ProfileStack.Navigator>
  );
}

/** Tombol Scan bulat menonjol di tengah navbar. */
const renderScanTabButton = (
  props: BottomTabBarButtonProps,
): React.JSX.Element => (
  <ScanTabButton
    onPress={props.onPress}
    accessibilityState={props.accessibilityState}
  />
);

export const MainTabNavigator: React.FC = () => (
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
      name="HomeTab"
      component={HomeStackNavigator}
      options={{ title: 'Home' }}
    />
    <Tab.Screen
      name="ConsultationTab"
      component={ConsultationStackNavigator}
      options={{ title: 'Konsultasi' }}
    />
    <Tab.Screen
      name="ScanTab"
      component={ScanStackNavigator}
      options={{ title: 'Scan', tabBarButton: renderScanTabButton }}
    />
    <Tab.Screen
      name="ScheduleTab"
      component={ScheduleStackNavigator}
      options={{ title: 'Jadwal' }}
    />
    <Tab.Screen
      name="ProfileTab"
      component={ProfileStackNavigator}
      options={{ title: 'Profil' }}
    />
  </Tab.Navigator>
);
