import { useLocalSearchParams } from 'expo-router';
import { Check, Copy, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { useData } from '@/data/store';
import type { Weekday } from '@/data/types';
import { WEEKDAYS } from '@/data/types';
import { WEEKDAY_SHORT } from '@/features/settings/hoursText';
import { CopyDaySheet } from '@/features/settings/CopyDaySheet';
import { DayBreaks } from '@/features/settings/DayBreaks';
import {
  addBreak,
  breakFaults,
  copyDay,
  hoursValid,
  openDay,
  removeBreak,
  setBreak,
  setDayOff,
  setHours,
  hoursChanged,
  type DayHours,
  type RoomDraft,
} from '@/features/settings/room';
import { useRoomDraft } from '@/features/settings/roomDraft';
import { TimeBox } from '@/features/settings/TimeBox';
import { TimeSheet } from '@/features/settings/TimeSheet';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

type Editing = { day: Weekday; edge: keyof DayHours; breakIndex: number | null };

// The working hours of a room (10.2, 10.4), under the title of the room screen: each weekday's hours or
// a day off, and the breaks of each working day. Saved into the room's draft; the room screen saves them
// with the room and asks first (10.5).
const RoomHours = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { editFor, update } = useRoomDraft();
  const { space } = useTheme();
  const { fontScale } = useWindowDimensions();
  // As the screen opened: what is saved here is compared with that.
  const [opened] = useState(() => editFor(id, data.clinic));
  const [draft, setDraft] = useState<RoomDraft>(opened.draft);
  const [editing, setEditing] = useState<Editing | null>(null);
  // The sheet stays mounted after it closes, so it can fade out; editing keeps what it showed.
  const [sheetOpen, setSheetOpen] = useState(false);
  // The same for the copy of a day: the day stays while the sheet fades out.
  const [copyFrom, setCopyFrom] = useState<Weekday | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [leaveAsked, setLeaveAsked] = useState(false);
  // Only "Зберегти години" keeps what was changed here.
  const leave = () => {
    if (hoursChanged(opened.draft, draft)) setLeaveAsked(true);
    else router.back();
  };
  useBackPress(leave);
  const edit = (next: Editing) => {
    setEditing(next);
    setSheetOpen(true);
  };

  const edited =
    editing &&
    (editing.breakIndex === null ? draft.hours[editing.day] : draft.breaks[editing.day]?.[editing.breakIndex]);
  const change = (time: string) => {
    if (!editing || !edited) return;
    const next = { ...edited, [editing.edge]: time };
    setDraft(
      editing.breakIndex === null
        ? setHours(draft, editing.day, next)
        : setBreak(draft, editing.day, editing.breakIndex, next),
    );
  };
  const edgeName = (edge: keyof DayHours) => (edge === 'start' ? 'з' : 'до');

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title={id === 'new' ? 'Новий кабінет' : 'Змінити кабінет'} onBack={leave} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.sm }}>
        {WEEKDAYS.map((day) => {
          const hours = draft.hours[day];
          const invalid = hours !== undefined && hours.start >= hours.end;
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
                    <TimeBox
                      time={hours.start}
                      accessibilityLabel={`${WEEKDAY_SHORT[day]} з`}
                      invalid={invalid}
                      onPress={() => edit({ day, edge: 'start', breakIndex: null })}
                    />
                    <Text color="textMuted">—</Text>
                    <TimeBox
                      time={hours.end}
                      accessibilityLabel={`${WEEKDAY_SHORT[day]} до`}
                      invalid={invalid}
                      onPress={() => edit({ day, edge: 'end', breakIndex: null })}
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
                      onPress={() => setDraft(openDay(draft, day))}
                    />
                  </>
                )}
              </View>
              {hours && (
                <>
                  <DayBreaks
                    dayName={WEEKDAY_SHORT[day]}
                    breaks={draft.breaks[day] ?? []}
                    faults={breakFaults(draft, day)}
                    onEdit={(index, edge) => edit({ day, edge, breakIndex: index })}
                    onRemove={(index) => setDraft(removeBreak(draft, day, index))}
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
                  </ButtonRow>
                </>
              )}
            </Card>
          );
        })}
      </ScrollView>
      <BottomBar>
        <Button
          label="Зберегти години"
          icon={Check}
          size="large"
          disabled={!hoursValid(draft)}
          onPress={() => {
            update(id, { base: opened.base, draft: { ...opened.draft, hours: draft.hours, breaks: draft.breaks } });
            router.back();
          }}
        />
      </BottomBar>
      <LeaveSheet
        visible={leaveAsked}
        subtitle="Зміни кабінету не збережені."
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

      {editing && edited && (
        <TimeSheet
          visible={sheetOpen}
          title={`${WEEKDAY_SHORT[editing.day]}${editing.breakIndex === null ? '' : ' перерва'} ${edgeName(editing.edge)}`}
          value={edited[editing.edge]}
          onChange={change}
          onClose={() => setSheetOpen(false)}
          extra={
            editing.breakIndex === null && (
              <Button
                label="Зробити вихідним"
                variant="muted"
                onPress={() => {
                  setDraft(setDayOff(draft, editing.day));
                  setSheetOpen(false);
                }}
              />
            )
          }
        />
      )}
    </View>
  );
};

export default RoomHours;
