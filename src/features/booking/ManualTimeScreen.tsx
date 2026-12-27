import type { LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { ClockTime } from '@/data/types';
import { formatMinutes, formatShortDate } from '@/format/date';
import { joinWithDots, lowerFirst } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { ClockWheels } from '@/ui/ClockWheels';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

import { initialManualTime, manualTimeView, type ManualData, type PatientSpan } from './manualTime';
import { hoursOf } from './slots';

export type ManualTimeScreenProps = {
  /** The records without whatever must not stand in the way (the visit being moved or corrected). */
  schedule: ManualData;
  now: string;
  service: { name: string; roomId: string; durationMin: number };
  day: string;
  /** The time chosen on the step before for this day, if any. */
  at: ClockTime | undefined;
  patientId: string | null;
  patientName: string;
  /** The other procedures of this booking with a time on this day. */
  picked: readonly PatientSpan[];
  /** The question under the warnings: "Записати все одно?". */
  question: string;
  saveLabel: (start: ClockTime) => string;
  saveIcon: LucideIcon;
  /** Why this time cannot be saved apart from being gone by, or null. */
  refusalOf?: (start: ClockTime) => string | null;
  onSave: (start: ClockTime) => void;
};

/** "Інший час вручну" (4.2): any future time, for when the doctor agreed to take the patient outside
 * the free windows; a time over another visit is shown with whose it is, and one outside the room's
 * working time says why. */
export const ManualTimeScreen = ({
  schedule,
  now,
  service,
  day,
  at,
  patientId,
  patientName,
  picked,
  question,
  saveLabel,
  saveIcon,
  refusalOf,
  onSave,
}: ManualTimeScreenProps) => {
  const router = useGuardedRouter();
  const { space } = useTheme();
  const toastSpace = useToastSpace();
  const [start, setStart] = useState(() => initialManualTime(at, hoursOf(schedule, service.roomId, day)?.start));
  const { end, future, others, sentences } = manualTimeView(schedule, {
    roomId: service.roomId,
    day,
    start,
    durationMin: service.durationMin,
    patientId,
    patientName,
    picked,
    now,
  });
  const refusal = refusalOf?.(start) ?? null;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Інший час"
        subtitle={joinWithDots(
          `${service.name}, ${formatMinutes(service.durationMin)}`,
          lowerFirst(formatShortDate(day)),
        )}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.lg + toastSpace, gap: space.lg }}>
        <Text variant="caption" color="textMuted">
          Для випадків, коли лікар погодився взяти пацієнта поза вільними вікнами.
        </Text>
        <ClockWheels value={start} onChange={setStart} />
        {/* Stays mounted, so TalkBack says a warning as the wheels bring it up. */}
        <View accessibilityLiveRegion="polite">
          {!future && (
            <Banner tone="warning">
              <Text variant="caption" weight="bold" color="warningText">
                Цей час уже минув. Виберіть інший.
              </Text>
            </Banner>
          )}
          {future && (others.length > 0 || sentences.length > 0) && (
            <Banner tone="warning">
              <Text variant="caption" color="warningText">
                {others.length > 0 && (
                  <>
                    <Text variant="caption" weight="bold" color="warningText">
                      {start}–{end} накладається
                    </Text>{' '}
                    {others.length === 1 ? 'на запис' : 'на записи'} {others.join(', ')}.{' '}
                  </>
                )}
                {sentences.map((sentence, position) => (
                  <Text
                    key={sentence}
                    variant="caption"
                    // Without overlaps with the room's visits, the first sentence is the bold lead.
                    weight={others.length === 0 && position === 0 ? 'bold' : 'regular'}
                    color="warningText"
                  >
                    {sentence}{' '}
                  </Text>
                ))}
                {question}
              </Text>
            </Banner>
          )}
        </View>
      </ScrollView>
      <BottomBar gap="md">
        {refusal !== null && (
          <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
            {refusal}
          </Text>
        )}
        <Button
          label={saveLabel(start)}
          icon={saveIcon}
          size="large"
          disabled={!future || refusal !== null}
          onPress={() => onSave(start)}
        />
        <Button label="Вибрати інший час" variant="outline" onPress={() => router.back()} />
      </BottomBar>
    </View>
  );
};
