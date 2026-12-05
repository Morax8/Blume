/**
 * Bubble pesan chat. Pesan sendiri di kanan (primer), lawan bicara di kiri
 * (kartu putih bergaris). Pesan beruntun dari pengirim yang sama digabung:
 * sudut sisi pengirim dirapatkan, ekor dan jam hanya di bubble terakhir.
 *
 * @format
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import { formatTime } from '../../utils/formatters';
import type { ChatMessage } from '../../types/user';

interface MessageBubbleProps {
  message: ChatMessage;
  /** True jika pesan dikirim oleh user yang sedang login. */
  isMine: boolean;
  /** Bubble pertama dalam rangkaian pesan beruntun (default true). */
  first?: boolean;
  /** Bubble terakhir dalam rangkaian: tampil ekor dan jam (default true). */
  last?: boolean;
}

const RADIUS = 20;
const TIGHT = 6;
const TAIL = 4;

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isMine,
  first = true,
  last = true,
}) => {
  const corners = isMine
    ? {
        borderTopRightRadius: first ? RADIUS : TIGHT,
        borderBottomRightRadius: last ? TAIL : TIGHT,
      }
    : {
        borderTopLeftRadius: first ? RADIUS : TIGHT,
        borderBottomLeftRadius: last ? TAIL : TIGHT,
      };
  return (
    <View
      style={[
        styles.wrapper,
        isMine ? styles.wrapperMine : styles.wrapperTheirs,
        first ? styles.groupStart : styles.groupInner,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isMine ? styles.bubbleMine : styles.bubbleTheirs,
          corners,
        ]}
      >
        <Text
          style={[styles.text, isMine ? styles.textMine : styles.textTheirs]}
        >
          {message.content}
        </Text>
        {last ? (
          <Text style={[styles.time, isMine && styles.timeMine]}>
            {formatTime(message.createdAt)}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
  },
  wrapperMine: {
    justifyContent: 'flex-end',
    paddingLeft: 48,
  },
  wrapperTheirs: {
    justifyContent: 'flex-start',
    paddingRight: 48,
  },
  groupStart: {
    marginTop: Spacing.sm + 2,
  },
  groupInner: {
    marginTop: 3,
  },
  bubble: {
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 9,
    borderRadius: RADIUS,
  },
  bubbleMine: {
    backgroundColor: Colors.primary,
  },
  bubbleTheirs: {
    backgroundColor: Colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  text: {
    fontSize: FontSize.md - 1,
    fontFamily: FontFamily.regular,
    lineHeight: 21,
  },
  textMine: {
    color: Colors.textOnPrimary,
  },
  textTheirs: {
    color: Colors.text,
  },
  time: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
    marginTop: 3,
    alignSelf: 'flex-end',
    color: Colors.textSecondary,
  },
  timeMine: {
    color: Colors.textOnPrimaryMuted,
  },
});
