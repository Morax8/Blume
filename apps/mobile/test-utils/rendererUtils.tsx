/**
 * Helper kecil untuk test screen dengan react-test-renderer
 * (proyek ini tidak memakai @testing-library/react-native).
 *
 * @format
 */

import React from 'react';
import ReactTestRenderer, {
  type ReactTestInstance,
  type ReactTestRenderer as Renderer,
} from 'react-test-renderer';

/** Gabungan semua teks di bawah node. */
export function textContent(node: ReactTestInstance | string): string {
  if (typeof node === 'string') {
    return node;
  }
  return node.children.map((child) => textContent(child)).join('');
}

/** Render elemen di dalam act() dan kembalikan renderer-nya. */
export async function render(element: React.ReactElement): Promise<Renderer> {
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer;
}

/** Node pertama ber-`onPress` yang teksnya memuat `label`; lempar error bila tidak ada. */
export function findPressable(root: ReactTestInstance, label: string): ReactTestInstance {
  const hits = root.findAll(
    (n) => typeof n.props.onPress === 'function' && textContent(n).includes(label),
  );
  if (hits.length === 0) {
    throw new Error(`Tidak ada elemen yang bisa di-press dengan teks "${label}"`);
  }
  return hits[0];
}

/** Tekan elemen ber-onPress yang teksnya memuat `label`. */
export async function press(renderer: Renderer, label: string): Promise<void> {
  const node = findPressable(renderer.root, label);
  await ReactTestRenderer.act(async () => {
    await node.props.onPress();
  });
}

/** Seluruh teks yang sedang tampil di renderer. */
export function screenText(renderer: Renderer): string {
  return textContent(renderer.root);
}
