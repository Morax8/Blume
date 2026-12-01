/**
 * @format
 */

import React from 'react';
import { AboutScreen } from '../src/screens/profile/AboutScreen';
import { HelpScreen } from '../src/screens/profile/HelpScreen';
import { ProfileScreen } from '../src/screens/profile/ProfileScreen';
import { APP_VERSION } from '../src/utils/constants';
import { press, render, screenText } from '../test-utils/rendererUtils';

/** Props navigasi palsu: screen hanya memakai navigate/goBack. */
function propsFor<T>(navigation: object): T {
  return { navigation, route: {} } as unknown as T;
}

describe('menu Profil', () => {
  const cases: Array<[string, string]> = [
    ['Edit Profil', 'EditProfile'],
    ['Notifikasi', 'Notifications'],
    ['Privasi & Keamanan', 'PrivacySecurity'],
    ['Bantuan', 'Help'],
    ['Tentang Blume', 'About'],
  ];

  test.each(cases)('menekan "%s" membuka route %s', async (label, route) => {
    const navigate = jest.fn();
    const renderer = await render(<ProfileScreen {...propsFor<React.ComponentProps<typeof ProfileScreen>>({ navigate })} />);
    await press(renderer, label);
    expect(navigate).toHaveBeenCalledWith(route);
  });
});

describe('AboutScreen', () => {
  test('menampilkan versi, info model, dan disclaimer', async () => {
    const renderer = await render(
      <AboutScreen {...propsFor<React.ComponentProps<typeof AboutScreen>>({ goBack: jest.fn() })} />,
    );
    const text = screenText(renderer);
    expect(text).toContain(`Versi ${APP_VERSION}`);
    expect(text).toContain('22 kelas');
    expect(text).toContain('89,57%');
    expect(text).toContain('Bukan diagnosis medis');
  });
});

describe('HelpScreen', () => {
  const question = 'Bagaimana cara scan kulit?';
  const answer = 'Buka tab Scan, arahkan kamera';

  test('FAQ membuka dan menutup jawaban saat ditekan', async () => {
    const renderer = await render(
      <HelpScreen {...propsFor<React.ComponentProps<typeof HelpScreen>>({ goBack: jest.fn() })} />,
    );
    expect(screenText(renderer)).toContain(question);
    expect(screenText(renderer)).not.toContain(answer);

    await press(renderer, question);
    expect(screenText(renderer)).toContain(answer);

    await press(renderer, question);
    expect(screenText(renderer)).not.toContain(answer);
  });
});
