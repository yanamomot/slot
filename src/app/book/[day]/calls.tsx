import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/store';
import { formatCallLine } from '@/features/booking/calls';
import { CallRow } from '@/features/booking/CallRow';
import { useBookingDraft } from '@/features/booking/draft';
import { patientsOnPhone } from '@/features/booking/person';
import { formatPhone } from '@/format/phone';
import { countPeople } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { ScreenHeader } from '@/ui/ScreenHeader';

// "Останні дзвінки" (3.1): the phone's call log of the last days; a tap puts the number into step 1.
const RecentCallsScreen = () => {
  const router = useGuardedRouter();
  const { activeCall, recentCalls, patients, now } = useData();
  const { takeNumber } = useBookingDraft();
  const { space } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <>
      <ScreenHeader title="Останні дзвінки" subtitle="Натисніть — номер підставиться" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + space.xl, gap: space.sm }}>
        {recentCalls.map((entry) => {
          const number = formatPhone(entry.phoneE164);
          const people = patientsOnPhone(patients, entry.phoneE164).length;
          const name =
            entry.contactName === null
              ? null
              : people > 1
                ? joinWithDots(entry.contactName, `${countPeople(people)} на номер`)
                : entry.contactName;
          const onLine =
            activeCall !== null && activeCall.phoneE164 === entry.phoneE164 && activeCall.startedAt === entry.at;
          return (
            <CallRow
              key={entry.id}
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
        })}
      </ScrollView>
    </>
  );
};

export default RecentCallsScreen;
