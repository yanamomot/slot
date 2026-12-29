import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ThemeProvider } from '@/theme/theme';

import { StaleTimeBanner } from '../StaleTimeBanner';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);

const banner = (message: string) => (
  <ThemeProvider>
    <StaleTimeBanner message={message} />
  </ThemeProvider>
);

describe('StaleTimeBanner', () => {
  it('is said once, by its announcement, when its reason changes', async () => {
    await render(banner('Цей час уже зайняли. Виберіть інший.'));
    await screen.rerender(banner('Цей час уже минув. Виберіть інший.'));

    expect(announce.mock.calls).toEqual([
      ['Цей час уже зайняли. Виберіть інший.'],
      ['Цей час уже минув. Виберіть інший.'],
    ]);
    // No live region besides: TalkBack would say each change a second time.
    expect(JSON.stringify(screen.toJSON())).not.toContain('"accessibilityLiveRegion":"polite"');
  });
});
