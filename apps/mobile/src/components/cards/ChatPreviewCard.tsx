import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';
import type { ChatPreviewItem } from '../../types/user';

type Props = {
  item: ChatPreviewItem;
  onPress: () => void;
};

export const ChatPreviewCard: React.FC<Props> = ({ item, onPress }) => (
  <Pressable style={styles.card} onPress={onPress}>
    <View style={styles.avatar}>
      <Ionicons name="person-outline" size={22} color={Colors.primary} />
    </View>
    <View style={styles.textWrap}>
      <Text style={styles.name} numberOfLines={1}>
        {item.doctorName}
      </Text>
      <Text style={styles.message} numberOfLines={1}>
        {item.lastMessage}
      </Text>
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.offWhite,
    borderRadius: 16,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.sheet,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  textWrap: {
    flex: 1,
  },
  name: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: Colors.text,
  },
  message: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});