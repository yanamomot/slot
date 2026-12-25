import { useLocalSearchParams } from 'expo-router';
import { Check, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { NEW_ROOM_BREAK, NEW_ROOM_HOURS } from '@/config';
import { useData } from '@/data/store';
import type { Weekday } from '@/data/types';
import { WEEKDAYS } from '@/data/types';
import { WEEKDAY_SHORT } from '@/features/settings/hoursText';
import { hoursValid, initialRoomDraft, type DayHours, type RoomDraft } from '@/features/settings/room';
import { useRoomDraft } from '@/features/settings/roomDraft';
import { TimeBox } from '@/features/settings/TimeBox';
import { TimeSheet } from '@/features/settings/TimeSheet';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

type Editing = { target: Weekday | 'break'; edge: keyof DayHours };

/** The hours a day off gets on "+ Години": those of the working day before it, or the usual ones. */
const hoursFor = (draft: RoomDraft, day: Weekday): DayHours => {
  const before = [...WEEKDAYS].reverse().find((item) => item < day && draft.hours[item]);
  return (before && draft.hours[before]) ?? { ...NEW_ROOM_HOURS };
};

// The working hours of a room (10.2, 10.4), under the title of the room screen: hours of each weekday or a day off, and the daily break.
// Saved into the room's draft; the room screen saves them with the room and asks first (10.5).
const RoomHours = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { draftFor, update } = useRoomDraft();
  const { space } = useTheme();
  const roomDraft = draftFor(id, initialRoomDraft(data.clinic, id));
  const [draft, setDraft] = useState<RoomDraft>(roomDraft);
  const [editing, setEditing] = useState<Editing | null>(null);
  // The sheet stays mounted after it closes, so it can fade out; editing keeps what it showed.
  const [sheetOpen, setSheetOpen] = useState(false);
  const edit = (next: NonNullable<typeof editing>) => {
    setEditing(next);
    setSheetOpen(true);
  };

  const setDay = (day: Weekday, hours: DayHours | undefined) => {
    const next = { ...draft.hours };
    if (hours) next[day] = hours;
    else delete next[day];
    setDraft({ ...draft, hours: next });
  };
  const edited = editing && (editing.target === 'break' ? draft.dailyBreak : draft.hours[editing.target]);
  const change = (time: string) => {
    if (!editing || !edited) return;
    const next = { ...edited, [editing.edge]: time };
    if (editing.target === 'break') setDraft({ ...draft, dailyBreak: next });
    else setDay(editing.target, next);
  };
  const edgeName = (edge: keyof DayHours) => (edge === 'start' ? 'з' : 'до');

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title={id === 'new' ? 'Новий кабінет' : 'Змінити кабінет'} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.sm }}>
        {WEEKDAYS.map((day) => {
          const hours = draft.hours[day];
          const invalid = hours !== undefined && hours.start >= hours.end;
          return (
            <View key={day} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Text weight="bold" style={{ width: space.xxl }}>
                {WEEKDAY_SHORT[day]}
              </Text>
              {hours ? (
                <>
                  <TimeBox
                    time={hours.start}
                    accessibilityLabel={`${WEEKDAY_SHORT[day]} з`}
                    invalid={invalid}
                    onPress={() => edit({ target: day, edge: 'start' })}
                  />
                  <Text color="textMuted">—</Text>
                  <TimeBox
                    time={hours.end}
                    accessibilityLabel={`${WEEKDAY_SHORT[day]} до`}
                    invalid={invalid}
                    onPress={() => edit({ target: day, edge: 'end' })}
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
                    onPress={() => setDay(day, hoursFor(draft, day))}
                  />
                </>
              )}
            </View>
          );
        })}
        <Card style={{ padding: space.lg, gap: space.sm, marginTop: space.md }}>
          <Text weight="bold">Щоденна перерва</Text>
          {draft.dailyBreak ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <TimeBox
                  time={draft.dailyBreak.start}
                  accessibilityLabel="Перерва з"
                  invalid={draft.dailyBreak.start >= draft.dailyBreak.end}
                  onPress={() => edit({ target: 'break', edge: 'start' })}
                />
                <Text color="textMuted">—</Text>
                <TimeBox
                  time={draft.dailyBreak.end}
                  accessibilityLabel="Перерва до"
                  invalid={draft.dailyBreak.start >= draft.dailyBreak.end}
                  onPress={() => edit({ target: 'break', edge: 'end' })}
                />
                <Button label="Прибрати" variant="muted" onPress={() => setDraft({ ...draft, dailyBreak: null })} />
              </View>
              <Text variant="caption" color="textMuted">
                Щодня в робочі дні. На цей час не записуватиме.
              </Text>
            </>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Text color="textMuted" style={{ flex: 1 }}>
                Немає
              </Text>
              <Button
                label="Додати перерву"
                icon={Plus}
                variant="soft"
                onPress={() => setDraft({ ...draft, dailyBreak: { ...NEW_ROOM_BREAK } })}
              />
            </View>
          )}
        </Card>
      </ScrollView>
      <BottomBar>
        <Button
          label="Зберегти години"
          icon={Check}
          size="large"
          disabled={!hoursValid(draft)}
          onPress={() => {
            update(id, { ...roomDraft, hours: draft.hours, dailyBreak: draft.dailyBreak });
            router.back();
          }}
        />
      </BottomBar>

      {editing && edited && (
        <TimeSheet
          visible={sheetOpen}
          title={
            editing.target === 'break'
              ? `Перерва ${edgeName(editing.edge)}`
              : `${WEEKDAY_SHORT[editing.target]} ${edgeName(editing.edge)}`
          }
          value={edited[editing.edge]}
          onChange={change}
          onClose={() => setSheetOpen(false)}
          extra={
            editing.target !== 'break' && (
              <Button
                label="Зробити вихідним"
                variant="muted"
                onPress={() => {
                  if (editing.target !== 'break') setDay(editing.target, undefined);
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
