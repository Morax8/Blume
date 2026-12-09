/**
 * Type definitions untuk React Navigation param lists.
 * Menjaga type-safety antar screen & navigator.
 *
 * @format
 */

import type { NavigatorScreenParams } from '@react-navigation/native';

/**
 * Root stack: switcher antara Auth flow dan Main (authenticated) flow.
 */
export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Main: NavigatorScreenParams<MainTabParamList>;
  /** Akun dokter (user.role === 'doctor'). */
  Doctor: NavigatorScreenParams<DoctorTabParamList>;
  /** Pusat notifikasi (pasien dan dokter, setelah login). */
  NotificationCenter: undefined;
};

/**
 * Stack untuk flow autentikasi (belum login).
 */
export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  /** Verifikasi kode OTP 6 digit setelah register. */
  Otp: { email: string };
};

/**
 * Bottom tabs utama (sudah login). Tiap tab menampung nested stack.
 * Params optional (| undefined) agar navigate('ScanTab') tanpa params valid.
 */
export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList> | undefined;
  ScanTab: NavigatorScreenParams<ScanStackParamList> | undefined;
  ConsultationTab:
    | NavigatorScreenParams<ConsultationStackParamList>
    | undefined;
  ScheduleTab: NavigatorScreenParams<ScheduleStackParamList> | undefined;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList> | undefined;
};

export type HomeStackParamList = {
  Home: undefined;
  HistoryDetail: { detectionId: string };
  Facilities: undefined;
};

export type ScanStackParamList = {
  CameraScan: undefined;
  /** imageUri hasil jepret kamera, dipakai ScanResultScreen untuk upload. */
  ScanResult: { imageUri: string };
};

export type ConsultationStackParamList = {
  /** detectionId: scan yang dibawa dari detail riwayat, diteruskan ke Booking. */
  DoctorList: { detectionId?: string } | undefined;
  Booking: { doctorId: string; doctorName: string; detectionId?: string };
};

/** Tab Jadwal: daftar booking dan ruang chat sesi. */
export type ScheduleStackParamList = {
  MyAppointments: undefined;
  ChatRoom: { doctorId: string; doctorName?: string; appointmentId: string };
  AppointmentDetail: { appointmentId: string };
};

export type ProfileStackParamList = {
  Profile: undefined;
  EditProfile: undefined;
  Notifications: undefined;
  PrivacySecurity: undefined;
  Help: undefined;
  About: undefined;
};

/** Bottom tabs akun dokter. */
export type DoctorTabParamList = {
  DoctorScheduleTab:
    | NavigatorScreenParams<DoctorScheduleStackParamList>
    | undefined;
  DoctorChatTab: NavigatorScreenParams<DoctorChatStackParamList> | undefined;
  DoctorProfileTab:
    | NavigatorScreenParams<DoctorProfileStackParamList>
    | undefined;
};

export type DoctorScheduleStackParamList = {
  DoctorSchedule: undefined;
  DoctorAppointmentDetail: { appointmentId: string };
  DoctorScanDetail: { appointmentId: string };
  DoctorChatRoom: { appointmentId: string; patientName: string };
  DoctorPracticeSchedule: undefined;
};

export type DoctorProfileStackParamList = {
  DoctorProfile: undefined;
  DoctorEditProfile: undefined;
  DoctorPrivacy: undefined;
  DoctorHelp: undefined;
  DoctorAbout: undefined;
};

export type DoctorChatStackParamList = {
  DoctorChatList: undefined;
  DoctorAppointmentDetail: { appointmentId: string };
  DoctorChatRoom: { appointmentId: string; patientName: string };
  DoctorScanDetail: { appointmentId: string };
};

/**
 * Nama-nama route tab, dipakai untuk mapping ikon tab bar.
 */
export type MainTabRouteName = keyof MainTabParamList;
