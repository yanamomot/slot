import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check, Copy, Plus } from '@/ui/icons';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { useData } from '@/data/store';
import type { Weekday } from '@/data/types';
import { WEEKDAYS } from '@/data/types';
import { WEEKDAY_NAME, WEEKDAY_SHORT } from '@/features/settings/hoursText';
import { CopyDaySheet } from '@/features/settings/CopyDaySheet';
import { DayBreaks } from '@/features/settings/DayBreaks';
import {
  addBreak,
  breakFaults,
  closedDayOf,
  copyDay,
  hoursBlocker,
  hoursFault,
  openDay,
  removeBreak,
  setBreak,
  setDayOff,
  setHours,
  hoursChanged,
  type ClosedDay,
  type RoomDraft,
} from '@/features/settings/room';
import { useRoomDraft } from '@/features/settings/roomDraft';
import { useAnnounce } from '@/hooks/useAnnounce';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
import { DisabledReason } from '@/ui/DisabledReason';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';
import { TimeInput, UNFINISHED_TIME } from '@/ui/TimeInput';
import { ToastScrollView } from '@/features/undo/ToastScroll';

/** Under a day whose hours end before they start. */
const HOURS_FAULT = 'Кінець роботи має бути пізніше за початок.';

// The working hours of a room (10.2, 10.4): each weekday's hours or a day off, and the breaks of each
// working day. "Готово" puts them into the room's form; the room screen saves them with the room and
// asks first (10.5), and says until then that they are not saved.
const RoomHoursForm = ({ id }: { id: string }) => {
  const router = useGuardedRouter();
  const data = useData();
  const { editFor, update } = useRoomDraft();
  const { space } = useTheme();
  const { fontScale } = useWindowDimensions();
  // As the screen opened: what is saved here is compared with that.
  const [opened] = useState(() => editFor(id, data.clinic));
  const [draft, setDraft] = useState<RoomDraft>(opened.draft);
  // The same for the copy of a day: the day stays while the sheet fades out.
  const [copyFrom, setCopyFrom] = useState<Weekday | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [leaveAsked, setLeaveAsked] = useState(false);
  // What «Зробити вихідним» took from each day, so «+ Години» gives that day its own hours back.
  const [closedDays, setClosedDays] = useState<Partial<Record<Weekday, ClosedDay>>>({});
  // Only "Готово" keeps what was changed here.
  const leave = () => {
    if (hoursChanged(opened.draft, draft)) setLeaveAsked(true);
    else router.back();
  };
  useBackPress(leave);
  const [unfinished, setUnfinished] = useState(false);
  const blocker = unfinished ? UNFINISHED_TIME : hoursBlocker(draft);
  // The red frame and the text under a day are seen; TalkBack is told which day, as a time is typed.
  const firstFault = WEEKDAYS.find((day) => hoursFault(draft, day));
  useAnnounce(firstFault === undefined ? null : `${WEEKDAY_NAME[firstFault]}: ${HOURS_FAULT}`);
  const name = opened.draft.name.trim();

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Години роботи"
        subtitle={name === '' ? (id === 'new' ? 'Новий кабінет' : undefined) : name}
        onBack={leave}
      />
      <ToastScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.sm }}>
        {WEEKDAYS.map((day) => {
          const hours = draft.hours[day];
          const invalid = hoursFault(draft, day);
          const added = addBreak(draft, day);
          return (
            <Card key={day} style={{ padding: space.md, gap: space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                {/* One width for every day, so the times line up; it grows with the system font. */}
                <Text weight="bold" style={{ width: space.xxl * fontScale }}>
                  {WEEKDAY_SHORT[day]}
                </Text>
                {hours ? (
                  <>
                    <TimeInput
                      time={hours.start}
                      accessibilityLabel={`${WEEKDAY_SHORT[day]} з`}
                      invalid={invalid}
                      onChange={(time) => setDraft(setHours(draft, day, { ...hours, start: time }))}
                      onUnfinished={setUnfinished}
                    />
                    <Text color="textMuted">–</Text>
                    <TimeInput
                      time={hours.end}
                      accessibilityLabel={`${WEEKDAY_SHORT[day]} до`}
                      invalid={invalid}
                      onChange={(time) => setDraft(setHours(draft, day, { ...hours, end: time }))}
                      onUnfinished={setUnfinished}
                    />
                  </>
                ) : (
                  <>
                    <Text color="textMuted" style={{ flex: 1 }}>
                      Вихідний
                    </Text>
                    <Button
                      label="+ Години"
                      variant="soft"
                      accessibilityLabel={`${WEEKDAY_SHORT[day]}: додати години`}
                      onPress={() => setDraft(openDay(draft, day, closedDays[day]))}
                    />
                  </>
                )}
              </View>
              {invalid && (
                <Text variant="caption" color="dangerText">
                  {HOURS_FAULT}
                </Text>
              )}
              {hours && (
                <>
                  <DayBreaks
                    dayName={WEEKDAY_SHORT[day]}
                    breaks={draft.breaks[day] ?? []}
                    faults={breakFaults(draft, day)}
                    onChange={(index, edge, time) => {
                      const edited = draft.breaks[day]?.[index];
                      if (edited) setDraft(setBreak(draft, day, index, { ...edited, [edge]: time }));
                    }}
                    onRemove={(index) => setDraft(removeBreak(draft, day, index))}
                    onUnfinished={setUnfinished}
                  />
                  <ButtonRow>
                    {added !== draft && (
                      <Button
                        label="Перерва"
                        icon={Plus}
                        variant="dashed"
                        accessibilityLabel={`${WEEKDAY_SHORT[day]}: додати перерву`}
                        onPress={() => setDraft(added)}
                      />
                    )}
                    <Button
                      label="Копіювати"
                      icon={Copy}
                      variant="secondary"
                      accessibilityLabel={`${WEEKDAY_SHORT[day]}: копіювати на інші дні`}
                      onPress={() => {
                        setCopyFrom(day);
                        setCopyOpen(true);
                      }}
                    />
                    <Button
                      label="Зробити вихідним"
                      variant="secondary"
                      accessibilityLabel={`${WEEKDAY_SHORT[day]}: зробити вихідним`}
                      onPress={() => {
                        setClosedDays({ ...closedDays, [day]: closedDayOf(draft, day) });
                        setDraft(setDayOff(draft, day));
                      }}
                    />
                  </ButtonRow>
                </>
              )}
            </Card>
          );
        })}
      </ToastScrollView>
      <BottomBar>
        {blocker !== null && <DisabledReason reason={blocker} />}
        <Button
          label="Готово"
          icon={Check}
          size="large"
          disabled={blocker !== null}
          onPress={() => {
            update(id, { base: opened.base, draft: { ...opened.draft, hours: draft.hours, breaks: draft.breaks } });
            router.back();
          }}
        />
      </BottomBar>
      <LeaveSheet
        visible={leaveAsked}
        subtitle="Зміни годин не збережені."
        onLeave={() => {
          setLeaveAsked(false);
          router.back();
        }}
        onStay={() => setLeaveAsked(false)}
      />

      {copyFrom !== null && (
        <CopyDaySheet
          visible={copyOpen}
          draft={draft}
          from={copyFrom}
          onCopy={(to, what) => setDraft(copyDay(draft, copyFrom, to, what))}
          onClose={() => setCopyOpen(false)}
        />
      )}
    </View>
  );
};

const RoomHours = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rooms } = useData();
  // A link to a room that is not there (a stale or mistyped one), as on the room screen.
  if (id !== 'new' && !rooms.some((item) => item.id === id)) return <Redirect href="/clinic/services" />;
  return <RoomHoursForm id={id} />;
};

export default RoomHours;
