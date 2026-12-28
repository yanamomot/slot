import { Check, Clock, Phone, type LucideIcon } from '@/ui/icons';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/AuthProvider';
import { useCalls } from '@/features/calls/CallsProvider';
import { reportError } from '@/features/crashes/reportProblem';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { IconCircle } from '@/ui/IconCircle';
import { Text } from '@/ui/Text';
import { ToastScrollView } from '@/features/undo/ToastScroll';

type Permission = 'callLog' | 'callerId';

/** How the last question went: she said no, or the phone could not ask at all. */
type Answer = 'refused' | 'failed';

// No contacts row: Android's contact picker lends the one picked number without a permission. `later`:
// where she can still allow it, said after a refusal.
const PERMISSIONS: readonly { key: Permission; icon: LucideIcon; title: string; why: string; later: string }[] = [
  {
    key: 'callLog',
    icon: Clock,
    title: 'Журнал дзвінків',
    why: 'Щоб показати останні дзвінки',
    later: 'Не дозволено. Дозволити можна пізніше в «Останніх дзвінках».',
  },
  {
    key: 'callerId',
    icon: Phone,
    title: 'Визначення номера',
    why: 'Щоб номер підставлявся сам під час дзвінка',
    later: 'Не дозволено. Увімкнути можна пізніше в Налаштуваннях.',
  },
];

const ASK_FAILED = 'Не вдалося запитати дозвіл. Спробуйте ще раз.';

// "Дозволи" (1.2), right after a sign-in. The app works without any of them (the number is typed by
// hand), so "Продовжити" is always open; it opens the app through the gate of the root layout.
const Onboarding = () => {
  const { finishWelcome } = useAuth();
  const calls = useCalls();
  const { colors, size, space } = useTheme();
  const insets = useSafeAreaInsets();
  const granted: Record<Permission, boolean> = {
    callLog: calls.callLogAccess === 'granted',
    callerId: calls.callerIdOn === true,
  };
  const [answers, setAnswers] = useState<Partial<Record<Permission, Answer>>>({});
  // The answer is said aloud here: a line that mounts together with its text stays silent in TalkBack.
  const ask = (key: Permission, later: string) => {
    setAnswers((last) => ({ ...last, [key]: undefined }));
    (key === 'callLog' ? calls.allowCallLog() : calls.allowCallerId()).then(
      (allowed) => {
        setAnswers((last) => ({ ...last, [key]: allowed ? undefined : 'refused' }));
        if (!allowed) AccessibilityInfo.announceForAccessibility(later);
      },
      (error: unknown) => {
        reportError(`Could not ask for ${key}`, error);
        setAnswers((last) => ({ ...last, [key]: 'failed' }));
        AccessibilityInfo.announceForAccessibility(ASK_FAILED);
      },
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <ToastScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.xl,
          paddingHorizontal: space.lg,
          paddingBottom: space.lg,
          gap: space.lg,
        }}
      >
        <Text variant="time" accessibilityRole="header">
          Кілька дозволів
        </Text>
        <Text color="textMuted">Два дозволи допоможуть не вводити номер вручну. Їх дають один раз.</Text>
        {PERMISSIONS.map(({ key, icon, title, why, later }) => (
          <Card key={key} style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <IconCircle icon={icon} />
            <View style={{ flex: 1 }}>
              <Text weight="bold">{title}</Text>
              <Text variant="caption" color="textMuted">
                {why}
              </Text>
              {!granted[key] && answers[key] !== undefined && (
                <Text
                  variant="caption"
                  weight="semibold"
                  color={answers[key] === 'failed' ? 'dangerText' : 'warningText'}
                >
                  {answers[key] === 'failed' ? ASK_FAILED : later}
                </Text>
              )}
            </View>
            {granted[key] ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                <Check size={size.iconSmall} color={colors.primaryText} />
                <Text variant="caption" weight="bold" color="primaryText">
                  Дозволено
                </Text>
              </View>
            ) : (
              <Button label="Дозволити" accessibilityLabel={`Дозволити: ${title}`} onPress={() => ask(key, later)} />
            )}
          </Card>
        ))}
        <Text color="textMuted">
          Можна продовжити й без них. Тоді номер треба ввести вручну або вибрати з контактів.
        </Text>
      </ToastScrollView>
      <BottomBar>
        <Button label="Продовжити" size="large" onPress={finishWelcome} />
      </BottomBar>
    </View>
  );
};

export default Onboarding;
