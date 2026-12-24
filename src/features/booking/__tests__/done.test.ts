import { describe, expect, it } from '@jest/globals';

import type { Appointment } from '@/data/types';

import { sayOnPhone } from '../done';

const visit = (startsAt: string): Appointment => ({
  id: startsAt,
  patientId: 'pt-koval',
  serviceId: 'svc-gastro',
  roomId: 'room-endo',
  startsAt,
  durationMin: 30,
  priceKop: 180_000,
  status: 'active',
  attended: null,
  reminder: null,
});

describe('sayOnPhone', () => {
  it('names the day once for visits of one day, in their order (2.6)', () => {
    expect(sayOnPhone([visit('2026-12-15T11:45:00+02:00'), visit('2026-12-15T11:00:00+02:00')])).toBe(
      'Чекаємо вас у\u00A0вівторок об\u00A011:00, а\u00A0потім об\u00A011:45',
    );
  });

  it('names each new day', () => {
    expect(sayOnPhone([visit('2026-12-15T11:00:00+02:00'), visit('2026-12-17T09:00:00+02:00')])).toBe(
      'Чекаємо вас у\u00A0вівторок об\u00A011:00, а\u00A0потім у\u00A0четвер о\u00A009:00',
    );
  });
});
