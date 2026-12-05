/**
 * @format
 */

import React from 'react';
import { AppointmentDetailScreen } from '../src/screens/consultation/AppointmentDetailScreen';
import { appointmentService } from '../src/services/appointmentService';
import { render, screenText } from '../test-utils/rendererUtils';

jest.mock('../src/services/appointmentService', () => ({
  appointmentService: { get: jest.fn(), getNote: jest.fn() },
}));

const get = appointmentService.get as jest.Mock;
const getNote = appointmentService.getNote as jest.Mock;

const appt = (hasNote: boolean) => ({
  id: 'a1',
  doctorId: 'dr1',
  doctor: { id: 'dr1', name: 'dr. Anindya', specialization: 'Kulit' },
  startsAt: '2030-01-01T02:00:00Z',
  endsAt: '2030-01-01T02:30:00Z',
  status: 'booked',
  phase: 'finished',
  serverNow: '2030-01-01T03:00:00Z',
  hasNote,
});

async function renderScreen() {
  const props = {
    navigation: { goBack: jest.fn(), navigate: jest.fn() },
    route: { params: { appointmentId: 'a1' } },
  } as unknown as React.ComponentProps<typeof AppointmentDetailScreen>;
  return render(<AppointmentDetailScreen {...props} />);
}

beforeEach(() => jest.clearAllMocks());

test('catatan terkirim tampil dengan label bukan resep resmi', async () => {
  get.mockResolvedValue(appt(true));
  getNote.mockResolvedValue({
    subjective: 'Gatal di lengan',
    objective: null,
    assessment: 'Dermatitis kontak',
    plan: null,
    advice: 'Salep hidrokortison 1%',
    status: 'published',
    publishedAt: '2030-01-01T02:40:00Z',
    updatedAt: '2030-01-01T02:40:00Z',
    editableUntil: '2030-01-08T02:30:00Z',
  });
  const renderer = await renderScreen();
  const text = screenText(renderer);
  expect(getNote).toHaveBeenCalledWith('a1');
  expect(text).toContain('dr. Anindya');
  expect(text).toContain('Gatal di lengan');
  expect(text).toContain('Dermatitis kontak');
  expect(text).toContain('Salep hidrokortison 1%');
  expect(text).toContain(
    'Saran pengobatan ini bukan resep resmi. Konsultasikan sebelum membeli obat keras.',
  );
});

test('tanpa catatan: pesan belum dikirim', async () => {
  get.mockResolvedValue(appt(false));
  const renderer = await renderScreen();
  expect(getNote).not.toHaveBeenCalled();
  expect(screenText(renderer)).toContain('Dokter belum mengirim catatan.');
});
