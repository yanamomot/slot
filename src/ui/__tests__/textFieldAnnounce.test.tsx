import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { render } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ThemeProvider } from '@/theme/theme';

import { TextField, type TextFieldProps } from '../TextField';

// The note and the error appear while the focus stays in the field, so TalkBack must be told them:
// a live region stays silent on text that mounts with its view.

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);

const field = (props: Partial<TextFieldProps>) => (
  <ThemeProvider>
    <TextField label="Телефон" value="" onChangeText={() => undefined} {...props} />
  </ThemeProvider>
);

afterEach(() => {
  announce.mockClear();
});

describe('TextField', () => {
  it('says nothing while it has neither a note nor an error', async () => {
    await render(field({}));
    expect(announce).not.toHaveBeenCalled();
  });

  it('says a note that appears, without its check mark', async () => {
    const screen = await render(field({}));
    await screen.rerender(field({ note: '✓ Уже є в записах' }));
    expect(announce).toHaveBeenCalledWith('Уже є в записах');
  });

  it('says the error instead of the note', async () => {
    await render(field({ note: '✓ Уже є в записах', error: 'У номері має бути 10 цифр' }));
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('У номері має бути 10 цифр');
  });

  it('says the same error only once, however often the field redraws', async () => {
    const screen = await render(field({ error: 'Вкажіть ім’я' }));
    await screen.rerender(field({ error: 'Вкажіть ім’я', value: 'К' }));
    expect(announce).toHaveBeenCalledTimes(1);
  });
});
