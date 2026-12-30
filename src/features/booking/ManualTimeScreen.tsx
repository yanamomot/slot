import type { LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { hoursOf } from '@/data/slots';
import type { ClockTime } from '@/data/types';
import { ToastScrollView } from '@/features/undo/ToastScroll';
import { formatMinutes, formatShortDate } from '@/format/date';
import { joinWithDots, lowerFirst } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useAnnounce } from '@/hooks/useAnnounce';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { DisabledReason } from '@/ui/DisabledReason';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';
import { TimeInput, UNFINISHED_TIME } from '@/ui/TimeInput';

import { initialManualTime, manualTimeView, type ManualData, type PatientSpan } from './manualTime';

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
  /** The question under the warnings: "Записати все одно?", or "Взяти цей час все одно?" when the button
   * goes on to the next service, since the time is not asked about again at the save. */
  question: string;
  saveLabel: (start: ClockTime) => string;
  /** Only a button that saves carries an icon. */
  saveIcon?: LucideIcon;
  /** Why this time cannot be saved apart from being gone by, or null. */
  refusalOf?: (start: ClockTime) => string | null;
  onSave: (start: ClockTime) => void;
};

/** "Час вручну" (4.2), opened by "Інший час вручну…": any future time, for when the doctor agreed to
 * take the patient outside the free time; a time over another visit is shown with whose it is, and one outside the room's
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
  const [unfinished, setUnfinished] = useState(false);
  const refusal = refusalOf?.(start) ?? null;
  // Said when it appears: the reason mounts together with its text, which a live region does not say.
  // An unfinished time is not said: it would be heard at every first digit.
  useAnnounce(refusal);
  const reason = unfinished ? UNFINISHED_TIME : refusal;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Час вручну"
        subtitle={joinWithDots(
          `${service.name}, ${formatMinutes(service.durationMin)}`,
          lowerFirst(formatShortDate(day)),
        )}
        onBack={() => router.back()}
      />
      <ToastScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.lg, gap: space.lg }}>
        <Text variant="caption" color="textMuted">
          Для випадків, коли лікар погодився взяти пацієнта не у вільний час.
        </Text>
        <TimeInput
          time={start}
          accessibilityLabel="Час"
          size="large"
          onChange={setStart}
          onUnfinished={setUnfinished}
        />
        {/* Stays mounted, so TalkBack says a warning as a typed time brings it up. */}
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
      </ToastScrollView>
      <BottomBar gap="md">
        {reason !== null && <DisabledReason reason={reason} />}
        <Button
          label={saveLabel(start)}
          icon={saveIcon}
          size="large"
          disabled={!future || reason !== null}
          onPress={() => onSave(start)}
        />
        <Button label="Назад до вільного часу" variant="outline" onPress={() => router.back()} />
      </BottomBar>
    </View>
  );
};
