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

const mounted: Renderer[] = [];

// Unmount semua renderer setelah tiap test supaya komponen lama tidak ikut
// bereaksi (di luar act) saat store global di-reset di test berikutnya.
afterEach(async () => {
  await ReactTestRenderer.act(async () => {
    mounted.splice(0).forEach((r) => r.unmount());
  });
});

/** Render elemen di dalam act() dan kembalikan renderer-nya. */
export async function render(element: React.ReactElement): Promise<Renderer> {
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  mounted.push(renderer);
  return renderer;
}

/**
 * Node ber-`onPress` terdalam yang teksnya memuat `label` (= Pressable asli,
 * bukan komponen pembungkusnya); lempar error bila tidak ada.
 */
export function findPressable(root: ReactTestInstance, label: string): ReactTestInstance {
  const hits = root.findAll(
    (n) => typeof n.props.onPress === 'function' && textContent(n).includes(label),
  );
  if (hits.length === 0) {
    throw new Error(`Tidak ada elemen yang bisa di-press dengan teks "${label}"`);
  }
  return hits[hits.length - 1];
}

/** True bila tombol dengan teks `label` nonaktif. */
export function isDisabled(renderer: Renderer, label: string): boolean {
  return findPressable(renderer.root, label).props.disabled === true;
}

/** Tekan elemen ber-onPress yang teksnya memuat `label` (diabaikan bila disabled, seperti sentuhan asli). */
export async function press(renderer: Renderer, label: string): Promise<void> {
  const node = findPressable(renderer.root, label);
  if (node.props.disabled === true) {
    return;
  }
  await ReactTestRenderer.act(async () => {
    await node.props.onPress();
  });
}

/** Seluruh teks yang sedang tampil di renderer. */
export function screenText(renderer: Renderer): string {
  return textContent(renderer.root);
}

/** Ketik ke TextInput ber-`testID`. */
export async function changeText(
  renderer: Renderer,
  testID: string,
  text: string,
): Promise<void> {
  const nodes = renderer.root.findAll(
    (n) => n.props.testID === testID && typeof n.props.onChangeText === 'function',
  );
  if (nodes.length === 0) {
    throw new Error(`Tidak ada input dengan testID "${testID}"`);
  }
  await ReactTestRenderer.act(async () => {
    nodes[nodes.length - 1].props.onChangeText(text);
  });
}
