import { FlashList } from '@shopify/flash-list';
import { Phone } from '@/ui/icons';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { CALL_LOG_DAYS } from '@/config';
import { useData } from '@/data/store';
import { useCalls } from '@/features/calls/CallsProvider';
import { formatCallLine } from '@/features/booking/calls';
import { CallRow } from '@/features/booking/CallRow';
import { useBookingDraft } from '@/features/booking/draft';
import { peopleByPhone } from '@/features/booking/person';
import { reportError } from '@/features/crashes/reportProblem';
import { formatPhone } from '@/format/phone';
import { countPeople, pluralUk } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { IconCircle } from '@/ui/IconCircle';
import { SmallListGap } from '@/ui/ListGap';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';
import { ToastScrollView, ToastSpacer } from '@/features/undo/ToastScroll';

// "Останні дзвінки" (3.1): the phone's call log of the last days; a tap puts the number into step 1.
const RecentCallsScreen = () => {
  const router = useGuardedRouter();
  const { patients, now } = useData();
  const { activeCall, recentCalls, callLogAccess, allowCallLog } = useCalls();
  const { takeNumber } = useBookingDraft();
  const { space } = useTheme();
  const bottomSpace = useBottomSpace();
  const [askFailed, setAskFailed] = useState(false);
  // Counted once, not by going through all patients for every row that scrolls into view.
  const peopleOn = useMemo(() => peopleByPhone(patients), [patients]);

  // The first reading of the phone takes a moment: neither "no access" nor an empty list before it.
  if (callLogAccess === null) {
    return <ScreenHeader title="Останні дзвінки" onBack={() => router.back()} />;
  }

  // Without the call log (13.14): the number can still be typed or taken from the contacts in step 1.
  if (callLogAccess === 'denied') {
    return (
      <>
        <ScreenHeader title="Останні дзвінки" subtitle="Потрібен дозвіл" onBack={() => router.back()} />
        <ToastScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            gap: space.lg,
            padding: space.lg,
            paddingBottom: bottomSpace,
          }}
        >
          <View style={{ alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
            <IconCircle icon={Phone} size="large" />
            <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
              Немає доступу до журналу дзвінків
            </Text>
            <Text color="textMuted" style={{ textAlign: 'center' }}>
              Щоб бачити останні дзвінки, дозвольте доступ до журналу дзвінків. Без цього номер можна ввести вручну або
              вибрати з контактів.
            </Text>
          </View>
          <Button
            label="Дозволити"
            size="large"
            onPress={() => {
              setAskFailed(false);
              allowCallLog().catch((error: unknown) => {
                reportError('Could not ask for the call log', error);
                setAskFailed(true);
              });
            }}
          />
          {askFailed && (
            <Text weight="semibold" color="dangerText" style={{ textAlign: 'center' }}>
              Не вдалося запитати дозвіл. Спробуйте ще раз.
            </Text>
          )}
          <Button label="Ввести номер вручну" variant="outline" size="large" onPress={() => router.back()} />
        </ToastScrollView>
      </>
    );
  }

  if (recentCalls.length === 0) {
    return (
      <>
        <ScreenHeader title="Останні дзвінки" onBack={() => router.back()} />
        <ToastScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            gap: space.lg,
            padding: space.lg,
            paddingBottom: bottomSpace,
          }}
        >
          <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
            За останні {CALL_LOG_DAYS} {pluralUk(CALL_LOG_DAYS, ['день', 'дні', 'днів'])} дзвінків немає
          </Text>
          <Button label="Ввести номер вручну" variant="outline" size="large" onPress={() => router.back()} />
        </ToastScrollView>
      </>
    );
  }

  return (
    <>
      <ScreenHeader
        title="Останні дзвінки"
        subtitle="Натисніть на дзвінок, щоб підставити номер"
        onBack={() => router.back()}
      />
      {/* A week of a clinic's phone is hundreds of calls, so only the rows on screen are drawn. */}
      <FlashList
        ListFooterComponent={ToastSpacer}
        data={recentCalls}
        // FlashList holds the first row on screen in place by default: a new call would appear above it.
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(entry) => entry.id}
        renderItem={({ item: entry }) => {
          const number = formatPhone(entry.phoneE164);
          const people = peopleOn.get(entry.phoneE164) ?? 0;
          const name =
            entry.contactName === null
              ? null
              : people > 1
                ? joinWithDots(entry.contactName, `на цьому номері ${countPeople(people)}`)
                : entry.contactName;
          const onLine =
            activeCall !== null && activeCall.phoneE164 === entry.phoneE164 && activeCall.startedAt === entry.at;
          return (
            <CallRow
              kind={entry.kind}
              title={name ?? number}
              subtitle={name === null ? 'Не в контактах' : number}
              when={onLine ? 'Зараз на лінії' : formatCallLine(entry, now)}
              onLine={onLine}
              onPress={() => {
                takeNumber(
                  entry.phoneE164,
                  onLine ? { kind: 'line' } : { kind: 'log', callId: entry.id },
                  entry.contactName,
                );
                router.back();
              }}
            />
          );
        }}
        ItemSeparatorComponent={SmallListGap}
        contentContainerStyle={{ padding: space.lg, paddingBottom: bottomSpace }}
      />
    </>
  );
};

export default RecentCallsScreen;
