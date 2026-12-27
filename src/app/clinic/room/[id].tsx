import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';

import { changesFrom, type ClinicChange } from '@/data/clinicChange';
import { useData } from '@/data/store';
import type { Appointment } from '@/data/types';
import { AffectedVisits } from '@/features/settings/AffectedVisits';
import { useChange } from '@/features/settings/change';
import { comingVisits, conflictsOf } from '@/features/settings/conflicts';
import { WEEKDAYS } from '@/data/types';
import { hoursSummary } from '@/features/settings/hoursText';
import { hoursChanged, initialRoomDraft, ROOM_COLORS, roomChanged, withRoom } from '@/features/settings/room';
import { useRoomDraft } from '@/features/settings/roomDraft';
import { countAppointments, countProcedures, pluralUk } from '@/format/plural';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import type { RoomColorKey } from '@/theme/tokens';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { Tappable } from '@/ui/Tappable';

const COLOR_NAMES: Readonly<Record<RoomColorKey, string>> = {
  blue: 'Синій',
  teal: 'Бірюзовий',
  purple: 'Фіолетовий',
  orange: 'Помаранчевий',
  pink: 'Рожевий',
  green: 'Зелений',
};

// A room: new (10.1, id "new") or changed (10.3). Its hours are edited on their own screen (10.2,
// 10.4); new hours always ask first (10.5), and the visits they leave out are moved (10.6).
const RoomForm = ({ id }: { id: string }) => {
  const router = useGuardedRouter();
  const data = useData();
  const { start } = useChange();
  const { editFor, update, clear } = useRoomDraft();
  const { colors, roomColors, radius, size, space } = useTheme();
  const [sheet, setSheet] = useState<'hours' | 'hide' | 'leave' | null>(null);
  // The change with the new hours, made when "Зберегти" asks about them.
  const [asked, setAsked] = useState<{ apply: ClinicChange } | null>(null);
  // The draft belongs to this screen: leaving it, saved or not, drops it.
  useEffect(() => clear, [clear]);

  const isNew = id === 'new';
  const { base, draft } = editFor(id, data.clinic);
  const setDraft = (next: typeof draft) => update(id, { base, draft: next });
  const room = data.rooms.find((item) => item.id === id);
  const summary = hoursSummary(
    WEEKDAYS.flatMap((weekday) => {
      const hours = draft.hours[weekday];
      return hours ? [{ weekday, ...hours }] : [];
    }),
    WEEKDAYS.flatMap((weekday) => (draft.breaks[weekday] ?? []).map((item) => ({ weekday, ...item }))),
  );
  const ready = draft.name.trim() !== '';
  const roomId = isNew ? null : id;
  const outside: Appointment[] =
    sheet === 'hours' && asked ? conflictsOf(data.clinic, asked.apply(data.clinic), data.now) : [];

  const close = () => router.back();
  // "Зберегти години" only fills this form, so leaving it with something unsaved asks first.
  const leave = () => {
    if (roomChanged(initialRoomDraft(base, id), draft)) setSheet('leave');
    else close();
  };
  useBackPress(leave);
  /** Leaves the screen only once the change is saved; otherwise «Не вдалося зберегти на телефоні» shows over it. */
  const saveAndClose = async (change: ClinicChange) => {
    if (await data.changeClinic(change)) close();
  };
  const save = async () => {
    const apply = changesFrom(base, withRoom(base, roomId ?? data.newId(), draft, data.newId));
    if (roomId && hoursChanged(initialRoomDraft(base, roomId), draft)) {
      setAsked({ apply });
      setSheet('hours');
      return;
    }
    await saveAndClose(apply);
  };
  const moveOutside = () => {
    if (!asked) return;
    setSheet(null);
    start(
      {
        apply: asked.apply,
        conflicts: outside,
        returnTo: '/clinic/services',
        subtitle: `${countAppointments(outside.length)} поза новими годинами`,
        saveLabel: 'Перенести й змінити години',
        done: 'години змінено',
      },
      data.clinic,
      data.now,
    );
    router.push('/clinic/conflicts');
  };
  const setHidden = async (hidden: boolean) => {
    if (!room) return;
    setSheet(null);
    await saveAndClose((current) => ({
      ...current,
      rooms: current.rooms.map((item) => (item.id === room.id ? { ...item, hidden } : item)),
    }));
  };
  const procedures = room ? data.services.filter((item) => item.roomId === room.id && !item.hidden).length : 0;
  const coming = room ? comingVisits(data, data.now, (item) => item.roomId === room.id).length : 0;

  return (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
      <ScreenHeader title={isNew ? 'Новий кабінет' : 'Змінити кабінет'} onBack={leave} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}
      >
        <TextField
          label="Назва"
          value={draft.name}
          onChangeText={(name) => setDraft({ ...draft, name })}
          capitalize="sentences"
        />
        <View style={{ gap: space.sm }}>
          <Text variant="caption" weight="semibold" color="textMuted">
            Колір
          </Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {ROOM_COLORS.map((color) => {
              const selected = color === draft.color;
              return (
                <Tappable
                  key={color}
                  accessibilityRole="radio"
                  accessibilityLabel={COLOR_NAMES[color]}
                  accessibilityState={{ checked: selected }}
                  hitSlop={(size.control - size.swatch) / 2}
                  onPress={() => setDraft({ ...draft, color })}
                  style={{
                    width: size.swatch,
                    height: size.swatch,
                    borderRadius: radius.full,
                    backgroundColor: roomColors[color].dot,
                    outlineWidth: selected ? space.xxs : 0,
                    outlineOffset: space.xxs,
                    outlineColor: roomColors[color].dot,
                  }}
                />
              );
            })}
          </View>
        </View>
        <View style={{ gap: space.sm }}>
          <Text variant="caption" weight="semibold" color="textMuted">
            Години роботи
          </Text>
          <Card>
            <Tappable
              accessibilityRole="button"
              accessibilityHint="Відкриває години роботи"
              onPress={() => router.push({ pathname: '/clinic/room/hours', params: { id } })}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                padding: space.lg,
                borderRadius: radius.md,
                overflow: 'hidden',
              }}
            >
              <View style={{ flex: 1 }}>
                <Text weight="bold">{summary.hours}</Text>
                <Text variant="caption" color="textMuted">
                  {summary.rest}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text variant="caption" weight="semibold" color="primaryText">
                  Змінити
                </Text>
                <ChevronRight size={size.iconSmall} color={colors.primaryText} />
              </View>
            </Tappable>
          </Card>
        </View>
        {room &&
          (room.hidden ? (
            <Button label="Показати кабінет" variant="soft" onPress={() => setHidden(false)} />
          ) : (
            <Button label="Приховати кабінет" variant="dangerSoft" onPress={() => setSheet('hide')} />
          ))}
      </ScrollView>
      <BottomBar>
        <Button
          label={isNew ? 'Створити кабінет' : 'Зберегти'}
          icon={Check}
          size="large"
          disabled={!ready}
          onPress={save}
        />
      </BottomBar>

      <BottomSheet
        visible={sheet === 'leave'}
        onClose={() => setSheet(null)}
        title="Вийти без збереження?"
        subtitle="Зміни кабінету не збережені."
      >
        <Button
          label="Так, вийти"
          variant="danger"
          size="large"
          onPress={() => {
            setSheet(null);
            close();
          }}
        />
        <Button label="Ні, залишитися" variant="outline" size="large" onPress={() => setSheet(null)} />
      </BottomSheet>
      {room && (
        <BottomSheet
          visible={sheet === 'hours'}
          onClose={() => setSheet(null)}
          title={`Змінити години кабінету «${room.name}»?`}
          subtitle={`Нові години: ${summary.hours}`}
        >
          {outside.length > 0 && <AffectedVisits visits={outside} withWeekday />}
          {outside.length > 0 ? (
            <Button label="Перенести ці записи" size="large" onPress={moveOutside} />
          ) : (
            <Button
              label="Так, змінити"
              size="large"
              onPress={async () => {
                setSheet(null);
                if (asked) await saveAndClose(asked.apply);
              }}
            />
          )}
          <Button label="Ні, не змінювати" variant="outline" size="large" onPress={() => setSheet(null)} />
        </BottomSheet>
      )}
      {room && (
        <BottomSheet
          visible={sheet === 'hide'}
          onClose={() => setSheet(null)}
          title={`Приховати кабінет «${room.name}»?`}
        >
          <SheetBox>
            <Text>
              {procedures > 0
                ? `Зникнуть з вибору ${countProcedures(procedures)} й фільтр на календарі.`
                : 'Зникне фільтр на календарі.'}
            </Text>
            {coming > 0 && (
              <Text>
                <Text weight="bold">
                  {coming} {pluralUk(coming, ['майбутній запис', 'майбутні записи', 'майбутніх записів'])}
                </Text>
                {pluralUk(coming, [' залишиться.', ' залишаться.', ' залишаться.'])}
              </Text>
            )}
          </SheetBox>
          <Button label="Так, приховати" variant="danger" size="large" onPress={() => setHidden(true)} />
          <Button label="Ні, залишити" variant="outline" size="large" onPress={() => setSheet(null)} />
        </BottomSheet>
      )}
    </KeyboardAvoidingView>
  );
};

const RoomEdit = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { rooms } = useData();
  // A link to a room that is not there (a stale or mistyped one).
  if (id !== 'new' && !rooms.some((item) => item.id === id)) return <Redirect href="/clinic/services" />;
  return <RoomForm id={id} />;
};

export default RoomEdit;
