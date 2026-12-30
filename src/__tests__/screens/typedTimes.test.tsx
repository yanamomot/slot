import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import BookingLayout from '@/app/book/[day]/_layout';
import Done from '@/app/book/[day]/done';
import ManualTime from '@/app/book/[day]/manual';
import Services from '@/app/book/[day]/services';
import TimeStep from '@/app/book/[day]/time';
import ClinicLayout from '@/app/clinic/_layout';
import RoomLayout from '@/app/clinic/room/_layout';
import RoomHours from '@/app/clinic/room/hours';
import ServiceEdit from '@/app/clinic/service/[id]';
import { DEMO_NOW, demoData } from '@/data/demo';
import { demoId } from '@/data/demoIds';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { dayKeyOf } from '@/format/date';
import { appUnderTest, demoDatabase } from '@/testing/app.testing';

jest.mock('@/data/cloud/client');
jest.mock('@/features/calls/CallsProvider');

const UNFINISHED = 'Допишіть час';

const open = async (initialUrl: string) => {
  const app = appUnderTest(await demoDatabase());
  await renderRouter(
    {
      _layout: () => <ScreenStack />,
      'clinic/_layout': ClinicLayout,
      'clinic/room/_layout': RoomLayout,
      'clinic/room/hours': RoomHours,
      'clinic/service/[id]': ServiceEdit,
      'book/[day]/_layout': BookingLayout,
      'book/[day]/services': Services,
      'book/[day]/time': TimeStep,
      'book/[day]/manual': ManualTime,
      'book/[day]/done': Done,
    },
    { initialUrl, wrapper: app.wrapper },
  );
};

describe('"Години роботи" with a time half typed', () => {
  const openHours = async () => {
    await open(`/clinic/room/hours?id=${demoId('room-us')}`);
    await screen.findByText('Години роботи');
  };

  it('waits with "Допишіть час" until the time is whole', async () => {
    await openHours();
    await fireEvent.changeText(screen.getByLabelText('Вт з'), '9');
    expect(screen.getByText(UNFINISHED)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Готово' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Вт з'), '0930');
    expect(screen.queryByText(UNFINISHED)).toBeNull();
    expect(screen.getByRole('button', { name: 'Готово' })).toBeEnabled();
  });

  it('does not stay stopped when the half-typed break is removed', async () => {
    await openHours();
    await fireEvent.changeText(screen.getByLabelText('Вт перерва з'), '1');
    expect(screen.getByText(UNFINISHED)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(/^Вт: прибрати перерву/));
    expect(screen.queryByText(UNFINISHED)).toBeNull();
  });

  it('stays stopped when another field goes away while one is half typed', async () => {
    await openHours();
    await fireEvent.changeText(screen.getByLabelText('Вт з'), '1');
    const [mondayBreak] = screen.getAllByLabelText(/^Пн: прибрати перерву/);
    if (!mondayBreak) throw new Error('Monday has no break in the demo');
    await fireEvent.press(mondayBreak);
    expect(screen.getByText(UNFINISHED)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Готово' })).toBeDisabled();
  });
});

describe('the length of a procedure typed in hours and minutes', () => {
  it('says what is wrong with the length and saves only a length that can be', async () => {
    await open(`/clinic/service/${demoId('svc-gastro')}`);
    const save = await screen.findByRole('button', { name: 'Зберегти послугу' });
    await fireEvent.changeText(screen.getByLabelText('Тривалість: хвилини'), '75');
    expect(screen.getByText('Хвилин має бути до 59')).toBeOnTheScreen();
    expect(save).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Тривалість: хвилини'), '');
    await fireEvent.changeText(screen.getByLabelText('Тривалість: години'), '0');
    expect(screen.getByText('Напишіть тривалість')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Тривалість: години'), '1');
    expect(screen.queryByText('Напишіть тривалість')).toBeNull();
    expect(save).toBeEnabled();
  });

  it('selects what a duration field holds on focus, so the first digit typed replaces it', async () => {
    await open(`/clinic/service/${demoId('svc-gastro')}`);
    await screen.findByRole('button', { name: 'Зберегти послугу' });
    expect(screen.getByLabelText('Тривалість: години').props.selectTextOnFocus).toBe(true);
    expect(screen.getByLabelText('Тривалість: хвилини').props.selectTextOnFocus).toBe(true);
  });
});

describe('"Час вручну" with a time typed', () => {
  it('books at the typed time once it is whole, and not before', async () => {
    const today = dayKeyOf(DEMO_NOW);
    const patient = demoData.patients[0];
    if (!patient) throw new Error('The demo has no patient');
    await open(`/book/${today}/services?patientId=${patient.id}`);
    await fireEvent.press(await screen.findByText('Гастроскопія'));
    await fireEvent.press(screen.getByText(/^Далі — час/));
    await fireEvent.press(await screen.findByText('Інший час вручну…'));
    await screen.findByText('Час вручну');

    await fireEvent.changeText(screen.getByLabelText('Час'), '17');
    expect(screen.getByText(UNFINISHED)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Час'), '1740');
    expect(screen.queryByText(UNFINISHED)).toBeNull();
    expect(screen.getByRole('button', { name: /17:40/ })).toBeEnabled();
  });
});
