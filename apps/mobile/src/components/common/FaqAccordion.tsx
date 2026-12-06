/**
 * Daftar tanya-jawab yang dibuka-tutup satu per satu, di dalam satu kartu.
 *
 * @format
 */

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Card } from './Card';
import { Colors, FontFamily, FontSize, Spacing } from '../../utils/constants';

export interface FaqItem {
  question: string;
  answer: string;
}

export const FaqAccordion: React.FC<{ items: FaqItem[] }> = ({ items }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <Card style={styles.card}>
      {items.map((item, index) => {
        const open = openIndex === index;
        return (
          <View key={item.question}>
            <Pressable
              style={styles.row}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              onPress={() => setOpenIndex(open ? null : index)}
            >
              <Text style={styles.question}>{item.question}</Text>
              <Ionicons
                name={open ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={Colors.textSecondary}
              />
            </Pressable>
            {open ? <Text style={styles.answer}>{item.answer}</Text> : null}
            {index < items.length - 1 ? <View style={styles.divider} /> : null}
          </View>
        );
      })}
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  question: {
    flex: 1,
    fontSize: FontSize.md,
    fontFamily: FontFamily.medium,
    color: Colors.text,
    marginRight: Spacing.sm,
  },
  answer: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regular,
    color: Colors.textBody,
    lineHeight: 20,
    paddingBottom: Spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.divider,
  },
});
