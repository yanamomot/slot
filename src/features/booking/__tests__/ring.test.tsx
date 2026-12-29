import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';

import type { Service } from '@/data/types';
import { ThemeProvider } from '@/theme/theme';
import { CheckOption } from '@/ui/CheckOption';
import { RadioOption } from '@/ui/RadioOption';
import { TextField } from '@/ui/TextField';

import { ServiceOption } from '../ServiceOption';

// A picked option keeps the width of its border, so its text does not move on a tap: the stronger
// ring is drawn outside it.

const service: Service = {
  id: 'svc',
  roomId: 'room',
  name: 'Гастроскопія',
  durationMin: 30,
  priceKop: 180_000,
  hidden: false,
};

const borderOf = async (element: ReactElement, role: 'checkbox' | 'radio') => {
  await render(<ThemeProvider>{element}</ThemeProvider>);
  return StyleSheet.flatten(screen.getByRole(role).props.style).borderWidth;
};

describe('a picked option', () => {
  it('keeps its border width: CheckOption', async () => {
    const off = await borderOf(<CheckOption label="Біопсія" checked={false} onPress={() => undefined} />, 'checkbox');
    expect(await borderOf(<CheckOption label="Біопсія" checked onPress={() => undefined} />, 'checkbox')).toBe(off);
  });

  it('keeps its border width: ServiceOption', async () => {
    const card = (selected: boolean) => (
      <ServiceOption
        service={service}
        color="blue"
        selected={selected}
        onPress={() => undefined}
        onCramped={() => undefined}
      />
    );
    const off = await borderOf(card(false), 'checkbox');
    expect(await borderOf(card(true), 'checkbox')).toBe(off);
  });

  it('keeps its border width: RadioOption', async () => {
    const off = await borderOf(<RadioOption label="Так" selected={false} onPress={() => undefined} />, 'radio');
    expect(await borderOf(<RadioOption label="Так" selected onPress={() => undefined} />, 'radio')).toBe(off);
  });
});

describe('a phone field', () => {
  it('stops at a whole number', async () => {
    await render(
      <ThemeProvider>
        <TextField label="Номер телефону" value="067 123 45 6" onChangeText={() => undefined} phone />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Номер телефону').props.maxLength).toBe('067 123 45 67'.length);
  });
});
