/**
 * Pasangan warna yang benar-benar dirender di komponen (bukan hanya peran).
 *
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { StyleSheet, Text } from 'react-native';
import { MessageBubble } from '../src/components/cards/MessageBubble';
import { HomeHeroCard } from '../src/components/home/HomeHeroCard';
import { Button } from '../src/components/common/Button';
import { Colors } from '../src/utils/constants';
import type { ChatMessage } from '../src/types/user';

const message = { id: 'm1', content: 'Halo dok', createdAt: '2026-12-05T03:00:00Z' } as ChatMessage;

function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(el);
  });
  return r;
}

function timeColor(isMine: boolean): string {
  const texts = render(<MessageBubble message={message} isMine={isMine} />).root.findAllByType(Text);
  return StyleSheet.flatten(texts[texts.length - 1].props.style).color as string;
}

test('jam di gelembung sendiri memakai textOnPrimaryMuted', () => {
  expect(timeColor(true)).toBe(Colors.textOnPrimaryMuted);
});

test('jam di gelembung lawan tetap textSecondary', () => {
  expect(timeColor(false)).toBe(Colors.textSecondary);
});

test('tombol Scan Sekarang di kartu hero memakai varian secondary', () => {
  const button = render(<HomeHeroCard onScan={() => {}} />).root.findByType(Button);
  expect(button.props.variant).toBe('secondary');
});
