import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Card } from '../common/Card';
import { BorderRadius, Colors, FontFamily, Shadows, Spacing } from '../../utils/constants';
import { formatChatTime } from '../../utils/formatters';
import type { ChatPreviewItem } from '../../types/user';

type Props = {
  item: ChatPreviewItem;
  onPress: () => void;
};

export const ChatPreviewCard: React.FC<Props> = ({ item, onPress }) => (
  <Card onPress={onPress} radius={32} style={styles.card}>
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Ionicons name="person-outline" size={22} color={Colors.primary} />
      </View>

      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {item.doctorName}
        </Text>
        <Text style={styles.message} numberOfLines={1}>
          {item.lastMessage}
        </Text>
      </View>

      {/* <Text style={styles.time}>{formatChatTime(item.lastMessageAt)}</Text> */}
      {item.lastMessage ? (
        <Text style={styles.time}>{formatChatTime(item.lastMessageAt)}</Text>
      ) : null}
    </View>
  </Card>
);

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.md,
    ...Shadows.soft,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    marginHorizontal: Spacing.md,
  },
  name: {
    fontSize: 20,
    fontFamily: FontFamily.semiBold,
    color: Colors.text,
  },
  message: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
    color: Colors.textMeta,
    marginTop: 4,
  },
  time: {
    fontSize: 11,
    fontFamily: FontFamily.medium,
    color: Colors.textMeta,
  },
});