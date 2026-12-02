/**
 * @format
 */

import React from 'react';
import { ScanTabButton } from '../src/components/navigation/ScanTabButton';
import { press, render, screenText } from '../test-utils/rendererUtils';

describe('ScanTabButton', () => {
  test('menampilkan label Scan dan memanggil onPress saat ditekan', async () => {
    const onPress = jest.fn();
    const renderer = await render(<ScanTabButton onPress={onPress} />);
    expect(screenText(renderer)).toContain('Scan');
    await press(renderer, 'Scan');
    expect(onPress).toHaveBeenCalled();
  });

  test('menandai status terpilih untuk aksesibilitas', async () => {
    const renderer = await render(
      <ScanTabButton onPress={jest.fn()} accessibilityState={{ selected: true }} />,
    );
    const nodes = renderer.root.findAll(
      (n) => n.props.accessibilityRole === 'tab' && n.props.accessibilityState?.selected === true,
    );
    expect(nodes.length).toBeGreaterThan(0);
  });
});
