/**
 * Room chat konsultasi dengan dokter, dikunci oleh jendela sesi booking.
 *
 * Alur:
 *  1. GET /appointments/:id -> fase sesi (upcoming/active/finished/cancelled)
 *  2. POST /chat/rooms {doctorId} -> roomId asli (UUID); GET riwayat pesan
 *  3. socket.connect() + joinRoom + onMessage; kirim lewat ack — pesan balik
 *     lewat broadcast 'receiveMessage' (tidak di-append manual)
 *  4. Input hanya aktif saat fase 'active'; di luar itu tampil banner dan
 *     riwayat tetap terbaca. Server menolak pesan di luar sesi.
 *  5. unmount: leaveRoom + lepas semua listener + disconnect
 *
 * Akun dokter memakai layar yang sama: fase dari GET /doctor/appointments/:id,
 * room dari POST /doctor/appointments/:id/room, header nama pasien, dan chip
 * "Lihat scan" bila pasien melampirkan scan.
 *
 * @format
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { MessageBubble } from '../../components/cards/MessageBubble';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { appointmentService } from '../../services/appointmentService';
import { chatService } from '../../services/chatService';
import { doctorPortalService } from '../../services/doctorPortalService';
import { socketService } from '../../services/socketService';
import { useAuthStore } from '../../store/useAuthStore';
import { pesanError } from '../../utils/apiError';
import { currentPhase } from '../../utils/appointment';
import { BandScreen } from '../../components/common/BandScreen';
import { BorderRadius, Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatWibTime } from '../../utils/wib';
import { isDoctor } from '../../types/user';
import type { Appointment, ChatMessage, DetectionBrief } from '../../types/user';

/** Param pasien (stack Jadwal) atau dokter (stack Jadwal/Chat dokter). */
type ChatRoomParams =
  | { doctorId: string; doctorName?: string; appointmentId: string; patientName?: undefined }
  | { appointmentId: string; patientName: string; doctorId?: undefined; doctorName?: undefined };

interface Props {
  navigation: {
    goBack(): void;
    navigate(name: 'DoctorScanDetail', params: { appointmentId: string }): void;
  };
  route: { params: ChatRoomParams };
}

/** Data booking yang dibutuhkan layar ini (sama untuk pasien dan dokter). */
type SessionInfo = Pick<Appointment, 'status' | 'serverNow' | 'startsAt' | 'endsAt'> & {
  detection?: DetectionBrief | null;
};

const PHASE_TICK_MS = 15 * 1000;

/** Gabungkan dua daftar pesan: buang id ganda, urut waktu naik. */
function mergeMessages(a: ChatMessage[], b: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  [...a, ...b].forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((x, y) => x.createdAt.localeCompare(y.createdAt));
}

export const ChatRoomScreen: React.FC<Props> = ({ route, navigation }) => {
  const { doctorId, doctorName, appointmentId, patientName } = route.params;
  const currentUser = useAuthStore((state) => state.user);
  const doctorMode = isDoctor(currentUser);
  const insets = useSafeAreaInsets();

  const [roomId, setRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [connectionLost, setConnectionLost] = useState(false);
  const [appointment, setAppointment] = useState<SessionInfo | null>(null);
  // Mode dokter: booking acuan room (sumber chip "Lihat scan"), bisa beda dari yang dibuka.
  const [scanSource, setScanSource] = useState<{ id: string; hasScan: boolean } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const loadedAt = useRef(Date.now());
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const phase = appointment ? currentPhase(appointment, loadedAt.current, now) : 'upcoming';
  const canSend = phase === 'active' && !sending;

  const loadAppointment = useCallback(async (): Promise<SessionInfo> => {
    const data: SessionInfo = doctorMode
      ? await doctorPortalService.getAppointment(appointmentId)
      : await appointmentService.get(appointmentId);
    loadedAt.current = Date.now();
    setNow(loadedAt.current);
    setAppointment(data);
    return data;
  }, [appointmentId, doctorMode]);

  // Fase dihitung ulang berkala dari jam server saat data dimuat.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), PHASE_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Simpan roomId hasil resolve untuk cleanup (leaveRoom) saat unmount.
    let activeRoomId: string | null = null;

    const setup = async (): Promise<void> => {
      setLoading(true);
      setError(null);
      try {
        const first = await loadAppointment();
        if (cancelled) {
          return;
        }

        // Ambil roomId asli (UUID) dari backend — bukan doctorId.
        const room = doctorMode
          ? await doctorPortalService.openRoom(appointmentId)
          : await chatService.getOrCreateRoom(doctorId ?? '');
        if (cancelled) {
          return;
        }
        activeRoomId = room.id;
        setRoomId(room.id);
        if (doctorMode) {
          const refId = room.referenceAppointmentId ?? appointmentId;
          const ref =
            refId === appointmentId
              ? first
              : await doctorPortalService.getAppointment(refId).catch(() => null);
          if (cancelled) {
            return;
          }
          setScanSource(ref ? { id: refId, hasScan: ref.detection != null } : null);
        }

        const history = await chatService.getMessages(room.id);
        if (cancelled) {
          return;
        }
        setMessages(history);

        socketService.connect();
        socketService.joinRoom(room.id);
        socketService.onMessage((message: ChatMessage) => {
          if (cancelled) {
            return;
          }
          setMessages((prev) =>
            prev.some((m) => m.id === message.id)
              ? prev
              : [...prev, { ...message, isMine: message.senderId === currentUser?.id }],
          );
        });
        socketService.onConnectError(() => {
          if (!cancelled) {
            setConnectionLost(true);
          }
        });
        // Tersambung (ulang): masuk room lagi dan ambil pesan yang terlewat.
        socketService.onConnect(() => {
          if (cancelled || !activeRoomId) {
            return;
          }
          setConnectionLost(false);
          socketService.joinRoom(activeRoomId);
          chatService
            .getMessages(activeRoomId)
            .then((fresh) => {
              if (!cancelled) {
                setMessages((prev) => mergeMessages(prev, fresh));
              }
            })
            .catch(() => undefined);
        });
      } catch (err) {
        if (!cancelled) {
          setError(pesanError(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    setup();

    return () => {
      cancelled = true;
      if (activeRoomId) {
        socketService.leaveRoom(activeRoomId);
      }
      socketService.offMessage();
      socketService.offConnectError();
      socketService.offConnect();
      // Socket tetap terbuka: dipakai notifikasi selama login (useLiveNotifications).
    };
  }, [doctorId, appointmentId, doctorMode, currentUser?.id, loadAppointment]);

  const handleSend = async (): Promise<void> => {
    const content = input.trim();
    if (!content || !roomId || !canSend) {
      return;
    }
    setSending(true);
    setSendError(null);
    // Pesan akan balik lewat broadcast 'receiveMessage' — jangan append manual.
    const result = await socketService.sendMessage({ roomId, content });
    setSending(false);
    if (result.ok) {
      setInput('');
      return;
    }
    if (result.error === 'offline' || result.error === 'timeout') {
      setSendError('Koneksi terputus, coba lagi.');
      return;
    }
    setSendError('Pesan tidak terkirim. Sesi konsultasi tidak aktif.');
    loadAppointment().catch(() => undefined);
  };

  const bannerText = (): string | null => {
    if (phase === 'upcoming' && appointment) {
      return `Sesi dibuka pukul ${formatWibTime(appointment.startsAt)} WIB`;
    }
    if (phase === 'finished') {
      return 'Sesi selesai. Riwayat tetap bisa dibaca.';
    }
    if (phase === 'cancelled') {
      return 'Booking dibatalkan.';
    }
    return null;
  };

  const renderItem = ({ item }: { item: ChatMessage }): React.JSX.Element => (
    <MessageBubble message={item} isMine={item.isMine === true} />
  );

  const renderBody = (): React.JSX.Element => {
    if (loading) {
      return (
        <View style={styles.centerWrap}>
          <LoadingSpinner />
          <Text style={styles.centerText}>Membuka ruang chat…</Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centerWrap}>
          <Ionicons name="alert-circle-outline" size={40} color={Colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      );
    }

    const banner = bannerText();

    return (
      <>
        {connectionLost ? (
          <View style={styles.connectionStrip}>
            <Text style={styles.connectionText}>Koneksi terputus. Menyambung ulang…</Text>
          </View>
        ) : null}

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons
                name="chatbubbles-outline"
                size={40}
                color={Colors.textSecondary}
              />
              <Text style={styles.emptyText}>
                {phase === 'active'
                  ? `Mulai percakapan dengan ${doctorMode ? 'pasien' : 'dokter'}.`
                  : 'Belum ada pesan di sesi ini.'}
              </Text>
            </View>
          }
        />

        {banner ? (
          <View style={styles.banner}>
            <Ionicons name="time-outline" size={16} color={Colors.link} />
            <Text style={styles.bannerText}>{banner}</Text>
          </View>
        ) : null}
        {sendError ? <Text style={styles.sendError}>{sendError}</Text> : null}

        {/* Input bar */}
        <View
          style={[styles.inputBar, { paddingBottom: insets.bottom + Spacing.sm }]}>
          <TextInput
            testID="chat-input"
            style={[styles.input, phase !== 'active' && styles.inputLocked]}
            placeholder={phase === 'active' ? 'Tulis pesan…' : 'Chat terkunci'}
            placeholderTextColor={Colors.textPlaceholder}
            value={input}
            onChangeText={setInput}
            editable={phase === 'active'}
            multiline
          />
          <Pressable
            testID="chat-send"
            onPress={handleSend}
            disabled={!canSend || !input.trim()}
            style={[styles.sendButton, (!canSend || !input.trim()) && styles.sendDisabled]}>
            <Ionicons name="send" size={18} color={Colors.textOnPrimary} />
          </Pressable>
        </View>
      </>
    );
  };

  const hasScanChip = doctorMode && scanSource?.hasScan === true;

  return (
    // KeyboardAvoidingView membungkus seluruh layar (frame sejajar jendela),
    // jadi tidak perlu offset tinggi pita.
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BandScreen
        level="sub"
        title={doctorMode ? patientName : doctorName ?? 'Chat Dokter'}
        onBack={() => navigation.goBack()}
        below={
          hasScanChip ? (
            <Pressable
              testID="chat-scan"
              onPress={() =>
                navigation.navigate('DoctorScanDetail', { appointmentId: scanSource?.id ?? appointmentId })
              }
              style={styles.scanChip}>
              <Ionicons name="image-outline" size={14} color={Colors.link} />
              <Text style={styles.scanChipText}>Lihat scan</Text>
            </Pressable>
          ) : null
        }
        sheetStyle={styles.sheetPadding}>
        {renderBody()}
      </BandScreen>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  scanChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 4,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.card,
  },
  scanChipText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: Colors.link,
  },
  flex: {
    flex: 1,
  },
  sheetPadding: {
    paddingHorizontal: 30,
    paddingTop: 24,
  },
  connectionStrip: {
    paddingVertical: Spacing.xs + 2,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.errorLight,
    marginBottom: Spacing.sm,
  },
  connectionText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: Colors.error,
    textAlign: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
  },
  bannerText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.link,
  },
  sendError: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    marginTop: Spacing.xs,
  },
  inputLocked: {
    opacity: 0.5,
  },
  listContent: {
    paddingVertical: Spacing.md,
    flexGrow: 1,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl * 2,
  },
  emptyText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  centerText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
  errorText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.error,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    backgroundColor: Colors.card,
  },
  input: {
    flex: 1,
    maxHeight: 100,
    minHeight: 40,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceMuted,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.text,
    marginRight: Spacing.sm,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    opacity: 0.4,
  },
});
