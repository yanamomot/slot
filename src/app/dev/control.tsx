import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BOOKING_STEPS } from '@/config';
import { useData } from '@/data/store';
import type { ClockTime } from '@/data/types';
import { FreeTimes } from '@/features/booking/FreeTimes';
import { NoFreeTimeCard } from '@/features/booking/NoFreeTimeCard';
import { StaleTimeBanner } from '@/features/booking/StaleTimeBanner';
import { ToastScrollView } from '@/features/undo/ToastScroll';
import { dayKeyOf } from '@/format/date';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { DisabledReason } from '@/ui/DisabledReason';
import { Check } from '@/ui/icons';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

// The control page of the design profile (.claude/design/showcase.md): a booking time step built from
// .claude/design/patterns/booking-step.md and the element files only, with mocked times. ?state=empty
// shows a day with no free time, ?state=stale a picked time that was taken meanwhile.
const TIMES: readonly ClockTime[] = ['10:45', '11:30', '12:15', '13:00', '14:30'];

const ControlScreen = () => {
  const router = useRouter();
  const { state } = useLocalSearchParams<{ state?: string }>();
  const { space } = useTheme();
  const bottomSpace = useBottomSpace();
  const { now } = useData();
  const day = dayKeyOf(now);
  const [chosen, setChosen] = useState<ClockTime | null>(null);
  const empty = state === 'empty';
  const hasBar = !empty;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Коли гастроскопія?" subtitle="Крок 3 з 3 · Мельник Тарас" onBack={() => router.back()} />
      <ToastScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: hasBar ? space.lg : bottomSpace,
          gap: space.md,
        }}
      >
        <StepProgress step={3} total={BOOKING_STEPS} />
        <Banner tone="warning">
          <Text color="warningText">
            <Text weight="bold" color="warningText">
              Уже є запис на сьогодні
            </Text>
            : УЗІ нирок о 09:00.
          </Text>
        </Banner>
        {state === 'stale' && <StaleTimeBanner message="Час 11:30 уже зайняли. Виберіть інший." />}
        {empty ? (
          <NoFreeTimeCard day={day} roomName="Ендоскопія" reason="full" />
        ) : (
          <FreeTimes day={day} times={TIMES} selected={chosen} onPick={setChosen} />
        )}
        <Button
          label="Інший час вручну…"
          variant="soft"
          style={{ alignSelf: 'flex-start' }}
          onPress={() => setChosen(null)}
        />
      </ToastScrollView>
      {hasBar && (
        <BottomBar>
          {!chosen && <DisabledReason reason="Виберіть час" />}
          <Button label="Записати" icon={Check} size="large" disabled={!chosen} onPress={() => setChosen(null)} />
        </BottomBar>
      )}
    </View>
  );
};

const ControlRoute = () => (__DEV__ ? <ControlScreen /> : <Redirect href="/" />);

export default ControlRoute;
