/**
 * @format
 */

import React from 'react';
import { KeyboardAvoidingView, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { BandScreen } from '../src/components/common/BandScreen';
import { SubScreen } from '../src/components/common/SubScreen';
import { render, screenText } from '../test-utils/rendererUtils';

const backButtons = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => n.props.testID === 'header-back' && typeof n.props.onPress === 'function');

test('root tanpa tombol back', async () => {
  const r = await render(
    <BandScreen level="root" title="Profil">
      <Text>isi</Text>
    </BandScreen>,
  );
  expect(screenText(r)).toContain('Profil');
  expect(screenText(r)).toContain('isi');
  expect(backButtons(r)).toHaveLength(0);
});

test('sub punya tombol back yang memanggil onBack', async () => {
  const onBack = jest.fn();
  const r = await render(
    <BandScreen level="sub" title="Booking" onBack={onBack}>
      <Text>isi</Text>
    </BandScreen>,
  );
  expect(screenText(r)).toContain('Booking');
  const [back] = backButtons(r);
  ReactTestRenderer.act(() => back.props.onPress());
  expect(onBack).toHaveBeenCalledTimes(1);
});

test('root dan sub merender right dan below', async () => {
  for (const level of ['root', 'sub'] as const) {
    const r = await render(
      <BandScreen
        level={level}
        title="Judul"
        onBack={() => {}}
        right={<Text>KANAN</Text>}
        below={<Text>BAWAH</Text>}>
        <Text>isi</Text>
      </BandScreen>,
    );
    expect(screenText(r)).toContain('KANAN');
    expect(screenText(r)).toContain('BAWAH');
  }
});

test('root menerima judul berupa elemen', async () => {
  const r = await render(
    <BandScreen level="root" title={<Text>Halo, Demo</Text>}>
      <Text>isi</Text>
    </BandScreen>,
  );
  expect(screenText(r)).toContain('Halo, Demo');
});

test('SubScreen tanpa onBack jadi root, dengan onBack jadi sub', async () => {
  const root = await render(<SubScreen title="Jadwal Saya">x</SubScreen>);
  expect(backButtons(root)).toHaveLength(0);
  const sub = await render(
    <SubScreen title="Edit Profil" onBack={() => {}}>
      x
    </SubScreen>,
  );
  expect(backButtons(sub)).toHaveLength(1);
});

test('SubScreen: keyboard avoiding membungkus seluruh layar (pita ikut)', async () => {
  const r = await render(
    <SubScreen title="Edit Profil" onBack={() => {}}>
      x
    </SubScreen>,
  );
  const kav = r.root.findByType(KeyboardAvoidingView);
  expect(kav.findAllByType(BandScreen)).toHaveLength(1);
});
