import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import InputFilter from '@modules/input-filter/src/InputFilterModule';

import { ThemeProvider } from '@/theme/theme';

import { TimeInput } from '../TimeInput';

const field = (onChange: (time: string) => void, onUnfinished?: (unfinished: boolean) => void) => (
  <ThemeProvider>
    <TimeInput time="09:00" accessibilityLabel="Пн з" onChange={onChange} onUnfinished={onUnfinished} />
  </ThemeProvider>
);

describe('a time typed by hand', () => {
  it('is passed on once it is whole, with its colon', async () => {
    const onChange = jest.fn();
    await render(field(onChange));
    const input = screen.getByLabelText('Пн з');
    await fireEvent(input, 'focus', { nativeEvent: { target: 7 } });
    await fireEvent.changeText(input, '0');
    await fireEvent.changeText(input, '09');
    expect(input.props.value).toBe('09:');
    await fireEvent.changeText(input, '09:3');
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.changeText(input, '09:30');
    expect(onChange).toHaveBeenCalledWith('09:30');
  });

  it('turns red on a time that does not exist and passes nothing on', async () => {
    const onChange = jest.fn();
    await render(field(onChange));
    await fireEvent.changeText(screen.getByLabelText('Пн з'), '2500');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Пн з, такого часу немає')).toBeTruthy();
  });

  it('shows the time it holds again when she leaves it unfinished', async () => {
    await render(field(() => undefined));
    const input = screen.getByLabelText('Пн з');
    await fireEvent.changeText(input, '1');
    await fireEvent(input, 'blur');
    expect(screen.getByLabelText('Пн з').props.value).toBe('09:00');
  });

  it('tells the screen a time is unfinished until it is whole, so a save cannot keep the old one', async () => {
    const onUnfinished = jest.fn();
    await render(field(() => undefined, onUnfinished));
    const input = screen.getByLabelText('Пн з');
    await fireEvent.changeText(input, '1');
    expect(onUnfinished).toHaveBeenLastCalledWith(true);
    await fireEvent.changeText(input, '1030');
    expect(onUnfinished).toHaveBeenLastCalledWith(false);
  });

  it('counts a time that does not exist as unfinished', async () => {
    const onUnfinished = jest.fn();
    await render(field(() => undefined, onUnfinished));
    await fireEvent.changeText(screen.getByLabelText('Пн з'), '2500');
    expect(onUnfinished).toHaveBeenLastCalledWith(true);
  });

  it('is finished again once she leaves it, or once it goes away', async () => {
    const onUnfinished = jest.fn();
    const view = await render(field(() => undefined, onUnfinished));
    const input = screen.getByLabelText('Пн з');
    await fireEvent.changeText(input, '1');
    await fireEvent(input, 'blur');
    expect(onUnfinished).toHaveBeenLastCalledWith(false);
    await fireEvent.changeText(screen.getByLabelText('Пн з'), '1');
    await view.unmount();
    expect(onUnfinished).toHaveBeenLastCalledWith(false);
  });

  it('takes only digits from the keys', async () => {
    await render(field(() => undefined));
    await fireEvent(screen.getByLabelText('Пн з'), 'focus', { nativeEvent: { target: 7 } });
    expect(InputFilter.allowOnly).toHaveBeenCalledWith(7, '0123456789');
  });

  it('shows a time changed from outside instead of what was half typed', async () => {
    const view = await render(field(() => undefined));
    await fireEvent.changeText(screen.getByLabelText('Пн з'), '1');
    await view.rerender(
      <ThemeProvider>
        <TimeInput time="12:30" accessibilityLabel="Пн з" onChange={() => undefined} />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Пн з').props.value).toBe('12:30');
  });
});
