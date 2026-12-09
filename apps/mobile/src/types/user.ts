/**
 * Type definitions untuk data User, Doctor, auth, dan chat.
 *
 * @format
 */

/** Data user umum (pasien/pengguna aplikasi). */
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  phone?: string | null;
  createdAt?: string;
  /** 'patient' (default; sesi lama tanpa role juga dianggap pasien) atau 'doctor'. */
  role?: 'patient' | 'doctor';
  /** Id profil dokter untuk akun dokter; null untuk pasien. */
  doctorId?: string | null;
}

/** True bila user login adalah akun dokter. */
export function isDoctor(user: User | null | undefined): boolean {
  return user?.role === 'doctor';
}

/** Data dokter (dipakai di DoctorList & ChatRoom). */
export interface Doctor {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string | null;
  specialization: string;
  hospital?: string;
  /** Rating 0..5 */
  rating?: number;
  isOnline?: boolean;
  /** Biaya konsultasi (opsional, format bebas sesuai backend). */
  price?: number;
  /** Bio singkat dari dokter (maks 300 karakter). */
  bio?: string | null;
}

/** Payload login. */
export interface LoginPayload {
  email: string;
  password: string;
}

/** Payload register. */
export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

/** Respons standar dari endpoint auth. Sesuaikan dengan backend. */
export interface AuthResponse {
  token: string;
  user: User;
}

/** Status pesan chat. */
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

/**
 * Room chat konsultasi, dibuat lewat POST /api/chat/rooms {doctorId}.
 * `id` adalah UUID room yang dipakai untuk joinRoom & GET messages —
 * BUKAN doctorId.
 */
export interface ChatRoom {
  id: string;
  userId: string;
  doctorId: string;
  /** ISO timestamp. */
  createdAt: string;
  /** Portal dokter: booking acuan room (aktif -> akan datang -> terakhir selesai). */
  referenceAppointmentId?: string | null;
}

/** Satu pesan dalam room chat konsultasi. */
export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  /** ISO timestamp. */
  createdAt: string;
  status?: MessageStatus;
  /** True jika pesan dikirim oleh user yang sedang login. */
  isMine?: boolean;
}

/** Fase sesi booking, dihitung server. */
export type AppointmentPhase = 'upcoming' | 'active' | 'finished' | 'cancelled';

/** Satu slot 30 menit pada tanggal tertentu (WIB). */
export interface Slot {
  /** ISO UTC. */
  startsAt: string;
  available: boolean;
}

/** Booking konsultasi dengan dokter. */
export interface Appointment {
  id: string;
  doctorId: string;
  doctor: Doctor;
  /** ISO UTC. */
  startsAt: string;
  endsAt: string;
  note?: string | null;
  status: string;
  phase: AppointmentPhase;
  /** Jam server saat respons dibuat (ISO UTC). */
  serverNow: string;
  /** Scan yang dilampirkan pasien (opsional). */
  detection?: DetectionBrief | null;
  /** True bila dokter sudah mengirim catatan konsultasi. */
  hasNote?: boolean;
}

/** Ringkasan scan yang dilampirkan ke booking. */
export interface DetectionBrief {
  id: string;
  diseaseName: string;
  /** 0..1 */
  confidence: number;
  imageUrl: string;
}

/** Ringkasan pasien (dilihat dokter). */
export interface PatientBrief {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

/** Booking dari sisi dokter. */
export interface DoctorAppointment {
  id: string;
  startsAt: string;
  endsAt: string;
  phase: AppointmentPhase;
  status: string;
  note?: string | null;
  serverNow: string;
  patient: PatientBrief;
  roomId?: string | null;
  detection?: DetectionBrief | null;
  noteStatus?: NoteStatus;
}

/** Room chat dari sisi dokter, dengan booking acuan. */
export interface DoctorRoom {
  roomId: string;
  patient: PatientBrief;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
  appointmentId?: string | null;
  phase?: AppointmentPhase | null;
}

/** Jam praktik dokter: hari aktif (0 = Senin .. 6 = Minggu, jam 'HH:MM' WIB) + tanggal tutup. */
export interface PracticeSchedule {
  weekly: { weekday: number; start: string; end: string }[];
  closures: string[];
  isDefault?: boolean;
}

export type NoteStatus = 'none' | 'draft' | 'published';

/** Isi catatan konsultasi (SOAP + saran pengobatan). */
export interface NoteFields {
  subjective?: string | null;
  objective?: string | null;
  assessment?: string | null;
  plan?: string | null;
  advice?: string | null;
}

/** Catatan konsultasi dokter untuk satu booking. */
export interface ConsultationNote extends NoteFields {
  status: 'draft' | 'published';
  publishedAt?: string | null;
  updatedAt: string;
  /** Batas edit (ISO UTC): 7 hari setelah sesi selesai. */
  editableUntil: string;
}

export type NotificationKind =
  | 'booking_new'
  | 'booking_cancelled'
  | 'message'
  | 'note_published'
  | 'session_soon';

/** Notifikasi di dalam app. */
export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  targetType?: 'appointment' | 'room' | null;
  targetId?: string | null;
  read: boolean;
  /** ISO UTC (waktu kejadian terakhir). */
  createdAt: string;
}

/** Faskes (rumah sakit dengan poli kulit) untuk Faskes Terdekat. */
export interface Facility {
  id: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
}
