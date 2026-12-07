/**
 * Room chat konsultasi dengan dokter, dikunci oleh jendela sesi booking.
 *
 * Alur:
 *  1. GET /appointments/:id -> fase sesi (upcoming/active/finished/cancelled)
 *  2. POST /chat/rooms {doctorId} -> roomId asli (UUID); GET riwayat pesan
 *  3. socket.connect() + joinRoom + onMessage; kirim lewat ack — pesan balik
 *     lewat broadcast 'receiveMessage' (tidak di-append manual)
 *  4. Kolom ketik hanya ada saat fase 'active'; di luar itu diganti bar
 *     terkunci berisi alasannya, riwayat tetap terbaca. Server menolak pesan
 *     di luar sesi.
 *  5. unmount: leaveRoom + lepas semua listener (socket tetap terbuka)
 *
 * Akun dokter memakai layar yang sama: fase dari GET /doctor/appointments/:id,
 * room dari POST /doctor/appointments/:id/room, header nama pasien, dan tombol
 * "Lihat scan" bila pasien melampirkan scan.
 *
 * @format
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
import {
  BorderRadius,
  Colors,
  FontFamily,
  FontSize,
  Spacing,
} from '../../utils/constants';
import { formatDayLabel, isSameDay } from '../../utils/formatters';
import { formatWibDate, formatWibTime } from '../../utils/wib';
import { isDoctor } from '../../types/user';
import type {
  Appointment,
  ChatMessage,
  DetectionBrief,
} from '../../types/user';

/** Param pasien (stack Jadwal) atau dokter (stack Jadwal/Chat dokter). */
type ChatRoomParams =
  | {
      doctorId: string;
      doctorName?: string;
      appointmentId: string;
      patientName?: undefined;
    }
  | {
      appointmentId: string;
      patientName: string;
      doctorId?: undefined;
      doctorName?: undefined;
    };

interface Props {
  navigation: {
    goBack(): void;
    navigate(name: 'DoctorScanDetail', params: { appointmentId: string }): void;
  };
  route: { params: ChatRoomParams };
}

/** Data booking yang dibutuhkan layar ini (sama untuk pasien dan dokter). */
type SessionInfo = Pick<
  Appointment,
  'status' | 'serverNow' | 'startsAt' | 'endsAt'
> & {
  detection?: DetectionBrief | null;
};

const PHASE_TICK_MS = 15 * 1000;
/** Pesan beruntun dari pengirim sama dalam rentang ini digabung jadi satu rangkaian. */
const RUN_GAP_MS = 5 * 60 * 1000;

type ChatRow =
  | { kind: 'day'; key: string; label: string }
  | {
      kind: 'message';
      key: string;
      message: ChatMessage;
      first: boolean;
      last: boolean;
    };

function sameRun(a: ChatMessage, b: ChatMessage): boolean {
  return (
    a.senderId === b.senderId &&
    isSameDay(a.createdAt, b.createdAt) &&
    Math.abs(Date.parse(b.createdAt) - Date.parse(a.createdAt)) <= RUN_GAP_MS
  );
}

/** Gabungkan dua daftar pesan: buang id ganda, urut waktu naik. */
function mergeMessages(a: ChatMessage[], b: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  [...a, ...b].forEach(m => byId.set(m.id, m));
  return [...byId.values()].sort((x, y) =>
    x.createdAt.localeCompare(y.createdAt),
  );
}

export const ChatRoomScreen: React.FC<Props> = ({ route, navigation }) => {
  const { doctorId, doctorName, appointmentId, patientName } = route.params;
  const currentUser = useAuthStore(state => state.user);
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
  const [scanSource, setScanSource] = useState<{
    id: string;
    hasScan: boolean;
  } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const loadedAt = useRef(Date.now());
  const listRef = useRef<FlatList<ChatRow>>(null);

  const phase = appointment
    ? currentPhase(appointment, loadedAt.current, now)
    : 'upcoming';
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
              : await doctorPortalService
                  .getAppointment(refId)
                  .catch(() => null);
          if (cancelled) {
            return;
          }
          setScanSource(
            ref ? { id: refId, hasScan: ref.detection != null } : null,
          );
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
          setMessages(prev =>
            prev.some(m => m.id === message.id)
              ? prev
              : [
                  ...prev,
                  { ...message, isMine: message.senderId === currentUser?.id },
                ],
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
            .then(fresh => {
              if (!cancelled) {
                setMessages(prev => mergeMessages(prev, fresh));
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

  /** Baris status di bawah nama pada header. */
  const statusText = (): string => {
    if (!appointment) {
      return '';
    }
    switch (phase) {
      case 'active':
        return `Sesi berlangsung · sampai ${formatWibTime(
          appointment.endsAt,
        )} WIB`;
      case 'upcoming':
        return `Mulai ${formatWibTime(appointment.startsAt)} WIB`;
      case 'finished':
        return 'Sesi selesai';
      default:
        return 'Dibatalkan';
    }
  };

  // Sisipkan pemisah hari dan tandai awal/akhir rangkaian pesan beruntun.
  const rows = useMemo<ChatRow[]>(() => {
    const out: ChatRow[] = [];
    messages.forEach((m, i) => {
      const prev = messages[i - 1];
      const next = messages[i + 1];
      if (!prev || !isSameDay(prev.createdAt, m.createdAt)) {
        out.push({
          kind: 'day',
          key: `day-${m.id}`,
          label: formatDayLabel(m.createdAt),
        });
      }
      out.push({
        kind: 'message',
        key: m.id,
        message: m,
        first: !prev || !sameRun(prev, m),
        last: !next || !sameRun(m, next),
      });
    });
    return out;
  }, [messages]);

  const renderItem = ({ item }: { item: ChatRow }): React.JSX.Element =>
    item.kind === 'day' ? (
      <View style={styles.dayWrap}>
        <Text style={styles.dayText}>{item.label}</Text>
      </View>
    ) : (
      <MessageBubble
        message={item.message}
        isMine={item.message.isMine === true}
        first={item.first}
        last={item.last}
      />
    );

  const sessionHeader = appointment ? (
    <View style={styles.sessionCard}>
      <Ionicons name="shield-checkmark-outline" size={16} color={Colors.link} />
      <Text style={styles.sessionText}>
        {`Sesi konsultasi ${formatWibDate(
          appointment.startsAt,
        )}, ${formatWibTime(appointment.startsAt)}-${formatWibTime(
          appointment.endsAt,
        )} WIB. Pesan hanya bisa dikirim selama sesi berlangsung.`}
      </Text>
    </View>
  ) : undefined;

  const renderComposer = (): React.JSX.Element => {
    const banner = bannerText();
    if (banner) {
      return (
        <View
          testID="chat-locked"
          style={[
            styles.lockedBar,
            { paddingBottom: insets.bottom + Spacing.md },
          ]}
        >
          <View style={styles.lockedIcon}>
            <Ionicons
              name={
                phase === 'upcoming' ? 'time-outline' : 'lock-closed-outline'
              }
              size={16}
              color={Colors.textOnSecondary}
            />
          </View>
          <Text style={styles.lockedText}>{banner}</Text>
        </View>
      );
    }
    const ready = canSend && input.trim().length > 0;
    return (
      <View
        style={[styles.composer, { paddingBottom: insets.bottom + Spacing.sm }]}
      >
        <View style={styles.inputWrap}>
          <TextInput
            testID="chat-input"
            style={styles.input}
            placeholder="Tulis pesan…"
            placeholderTextColor={Colors.textPlaceholder}
            value={input}
            onChangeText={setInput}
            editable={phase === 'active'}
            multiline
          />
        </View>
        <Pressable
          testID="chat-send"
          accessibilityRole="button"
          accessibilityLabel="Kirim pesan"
          onPress={handleSend}
          disabled={!ready}
          style={({ pressed }) => [
            styles.sendButton,
            !ready && styles.sendDisabled,
            pressed && ready && styles.sendPressed,
          ]}
        >
          <Ionicons name="send" size={18} color={Colors.textOnPrimary} />
        </Pressable>
      </View>
    );
  };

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
          <Ionicons
            name="alert-circle-outline"
            size={40}
            color={Colors.error}
          />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      );
    }

    return (
      <>
        {connectionLost ? (
          <View style={styles.connectionStrip}>
            <Ionicons
              name="cloud-offline-outline"
              size={14}
              color={Colors.error}
            />
            <Text style={styles.connectionText}>
              Koneksi terputus. Menyambung ulang…
            </Text>
          </View>
        ) : null}

        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={item => item.key}
          renderItem={renderItem}
          style={styles.flex}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: true })
          }
          ListHeaderComponent={sessionHeader}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={28}
                  color={Colors.textOnSecondary}
                />
              </View>
              <Text style={styles.emptyText}>
                {phase === 'active'
                  ? `Mulai percakapan dengan ${
                      doctorMode ? 'pasien' : 'dokter'
                    }.`
                  : 'Belum ada pesan di sesi ini.'}
              </Text>
            </View>
          }
        />

        {sendError ? (
          <View style={styles.sendErrorWrap}>
            <Ionicons name="alert-circle" size={14} color={Colors.error} />
            <Text style={styles.sendError}>{sendError}</Text>
          </View>
        ) : null}
        {renderComposer()}
      </>
    );
  };

  const hasScanChip = doctorMode && scanSource?.hasScan === true;
  const name = (doctorMode ? patientName : doctorName) ?? 'Chat Dokter';
  const status = statusText();

  return (
    // KeyboardAvoidingView membungkus seluruh layar (frame sejajar jendela),
    // jadi tidak perlu offset tinggi pita.
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <BandScreen
        level="sub"
        title={
          <View style={styles.titleWrap}>
            <Text style={styles.titleName} numberOfLines={1}>
              {name}
            </Text>
            {status ? (
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusDot,
                    phase === 'active' && styles.statusDotLive,
                  ]}
                />
                <Text style={styles.statusText} numberOfLines={1}>
                  {status}
                </Text>
              </View>
            ) : null}
          </View>
        }
        onBack={() => navigation.goBack()}
        right={
          hasScanChip ? (
            <Pressable
              testID="chat-scan"
              accessibilityRole="button"
              accessibilityLabel="Lihat scan pasien"
              hitSlop={6}
              onPress={() =>
                navigation.navigate('DoctorScanDetail', {
                  appointmentId: scanSource?.id ?? appointmentId,
                })
              }
              style={({ pressed }) => [
                styles.scanButton,
                pressed && styles.scanPressed,
              ]}
            >
              <Ionicons name="image-outline" size={20} color={Colors.link} />
            </Pressable>
          ) : null
        }
        sheetStyle={styles.sheet}
      >
        {renderBody()}
      </BandScreen>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  sheet: {
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  titleWrap: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  titleName: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.semiBold,
    letterSpacing: -0.3,
    color: Colors.textOnBand,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.dotOffline,
  },
  statusDotLive: {
    backgroundColor: Colors.dotOnline,
  },
  statusText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.textOnBand,
  },
  scanButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
  },
  scanPressed: {
    opacity: 0.7,
  },
  connectionStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.xs + 2,
    backgroundColor: Colors.errorLight,
  },
  connectionText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: Colors.error,
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    alignSelf: 'center',
    maxWidth: 320,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceMuted,
    marginBottom: Spacing.sm,
  },
  sessionText: {
    flex: 1,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    lineHeight: 17,
    color: Colors.textBody,
  },
  dayWrap: {
    alignItems: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  dayText: {
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: 4,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
    backgroundColor: Colors.secondary,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: Colors.textOnSecondary,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xl * 2,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
  },
  emptyText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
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
  sendErrorWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    backgroundColor: Colors.errorLight,
  },
  sendError: {
    flex: 1,
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semiBold,
    color: Colors.error,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm + 2,
    backgroundColor: Colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  inputWrap: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
  },
  input: {
    maxHeight: 120,
    paddingHorizontal: Spacing.md,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: FontSize.md - 1,
    fontFamily: FontFamily.regular,
    color: Colors.text,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
  sendDisabled: {
    backgroundColor: Colors.primaryDisabled,
  },
  sendPressed: {
    backgroundColor: Colors.primaryPressed,
  },
  lockedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  lockedIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
  },
  lockedText: {
    flexShrink: 1,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semiBold,
    color: Colors.textBody,
  },
});
