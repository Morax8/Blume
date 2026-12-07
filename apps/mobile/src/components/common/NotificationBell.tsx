/**
 * Ikon lonceng dengan badge jumlah notifikasi belum dibaca (header root).
 *
 * @format
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNotificationStore } from '../../store/useNotificationStore';
import { Colors, FontFamily } from '../../utils/constants';

interface Props {
  onPress: () => void;
}

export const NotificationBell: React.FC<Props> = ({ onPress }) => {
  const unread = useNotificationStore(state => state.unread);
  return (
    <Pressable
      testID="notification-bell"
      accessibilityRole="button"
      accessibilityLabel={
        unread > 0 ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'
      }
      onPress={onPress}
      hitSlop={8}
      style={styles.badge}
    >
      <Ionicons name="notifications-outline" size={24} color={Colors.link} />
      {unread > 0 ? (
        <View testID="notification-badge" style={styles.count}>
          <Text style={styles.countText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 11,
    fontFamily: FontFamily.bold,
    color: Colors.white,
  },
});
