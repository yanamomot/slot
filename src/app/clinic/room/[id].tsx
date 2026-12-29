import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check, ChevronRight } from '@/ui/icons';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';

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
import { useClinicSave } from '@/features/settings/useClinicSave';
import { countAppointments, pluralUk } from '@/format/plural';
import { useAnnounce } from '@/hooks/useAnnounce';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import type { RoomColorKey } from '@/theme/tokens';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { useStacked } from '@/hooks/useStacked';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DisabledReason } from '@/ui/DisabledReason';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { Tappable } from '@/ui/Tappable';
import { ToastScrollView } from '@/features/undo/ToastScroll';

const COLOR_NAMES: Readonly<Record<RoomColorKey, string>> = {
  blue: 'Синій',
  teal: 'Бірюзовий',
  purple: 'Фіолетовий',
  orange: 'Помаранчевий',
  pink: 'Рожевий',
  green: 'Зелений',
};

/** Hiding or showing saves only that flag, so what is typed in the form goes. */
const TYPED_LOST = 'Зміни кабінету, які ви ввели, не збережуться.';
const HOURS_UNSAVED = 'Нові години ще не збережені. Натисніть «Зберегти кабінет».';

// A room: new (10.1, id "new") or changed (10.3). Its hours are edited on their own screen (10.2,
// 10.4); new hours always ask first (10.5), and the visits they leave out are moved (10.6).
const RoomForm = ({ id }: { id: string }) => {
  const router = useGuardedRouter();
  const data = useData();
  const { start } = useChange();
  const { editFor, update, clear } = useRoomDraft();
  const { colors, roomColors, radius, size, space } = useTheme();
  const [sheet, setSheet] = useState<'hours' | 'hide' | 'show' | 'leave' | null>(null);
  // The change with the new hours, made when "Зберегти кабінет" asks about them.
  const [asked, setAsked] = useState<{ apply: ClinicChange } | null>(null);
  const saveOnce = useClinicSave('leave');
  // Made once, so whatever saves this new room saves it under one id.
  const [newRoomId] = useState(() => data.newId());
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
  const { stacked: hoursStacked, onTextLayout: onHoursLayout } = useStacked(`${summary.hours}\n${summary.rest}`);
  const ready = draft.name.trim() !== '';
  const saved = initialRoomDraft(base, id);
  const unsaved = roomChanged(saved, draft);
  // "Готово" on the hours only fills this form: until "Зберегти кабінет" she is told they are not saved.
  const hoursUnsaved = !isNew && hoursChanged(saved, draft);
  // The note mounts with its text, as she comes back from the hours: TalkBack is told it then.
  useAnnounce(hoursUnsaved ? HOURS_UNSAVED : null);
  const roomId = isNew ? null : id;
  const outside: Appointment[] =
    sheet === 'hours' && asked ? conflictsOf(data.clinic, asked.apply(data.clinic), data.now) : [];

  const close = () => router.back();
  // "Готово" on the hours only fills this form, so leaving it with something unsaved asks first.
  const leave = () => {
    if (unsaved) setSheet('leave');
    else close();
  };
  useBackPress(leave);
  /** Leaves the screen only once the change is saved; otherwise «Не вдалося зберегти на телефоні» shows over it. */
  const saveAndClose = (change: ClinicChange) => saveOnce(change, close);
  const save = async () => {
    const apply = changesFrom(base, withRoom(base, roomId ?? newRoomId, draft, data.newId));
    if (roomId && hoursChanged(saved, draft)) {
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
        subtitle: (count) => `${countAppointments(count)} поза новими годинами`,
        saveLabel: () => 'Перенести й змінити години',
        saveEnding: 'змінити години',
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
  // Hiding or showing saves only the flag and closes the form, so with something typed its sheet says
  // in the button that the typed changes go.
  const show = async () => {
    if (unsaved) setSheet('show');
    else await setHidden(false);
  };
  const procedures = room ? data.services.filter((item) => item.roomId === room.id && !item.hidden).length : 0;
  const coming = room ? comingVisits(data, data.now, (item) => item.roomId === room.id).length : 0;

  return (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
      <ScreenHeader title={isNew ? 'Новий кабінет' : 'Змінити кабінет'} onBack={leave} />
      <ToastScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}
      >
        <TextField
          label="Назва"
          value={draft.name}
          onChangeText={(name) => setDraft({ ...draft, name })}
          placeholder="Наприклад, УЗІ"
          capitalize="sentences"
        />
        <View style={{ gap: space.sm }}>
          <Text variant="caption" weight="semibold" color="textMuted">
            Колір
          </Text>
          {/* Each colour is a square of the full touch size with the circle in its middle, and the squares touch,
              so the circles stay a gap apart. A hitSlop would not do: Android cuts it off at the row's edge. */}
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {ROOM_COLORS.map((color) => {
              const selected = color === draft.color;
              return (
                <Tappable
                  key={color}
                  accessibilityRole="radio"
                  accessibilityLabel={COLOR_NAMES[color]}
                  accessibilityState={{ checked: selected }}
                  onPress={() => setDraft({ ...draft, color })}
                  style={{
                    width: size.control,
                    height: size.control,
                    borderRadius: radius.full,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View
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
                </Tappable>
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
              style={[
                { gap: space.md, padding: space.lg, borderRadius: radius.md, overflow: 'hidden' },
                // «Змінити ›» goes under the hours when a time would break beside it (a large phone font).
                hoursStacked ? { alignItems: 'flex-start' } : { flexDirection: 'row', alignItems: 'center' },
              ]}
            >
              <View style={hoursStacked ? undefined : { flex: 1 }}>
                <Text weight="bold" onTextLayout={onHoursLayout}>
                  {summary.hours}
                </Text>
                <Text variant="caption" color="textMuted" onTextLayout={onHoursLayout}>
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
          {hoursUnsaved && (
            <Text variant="caption" weight="semibold" color="warningText">
              {HOURS_UNSAVED}
            </Text>
          )}
        </View>
        {room &&
          (room.hidden ? (
            <Button label="Показати кабінет" variant="soft" onPress={show} />
          ) : (
            <Button label="Приховати кабінет" variant="dangerSoft" onPress={() => setSheet('hide')} />
          ))}
      </ToastScrollView>
      <BottomBar>
        {!ready && <DisabledReason reason="Напишіть назву кабінету" />}
        <Button
          label={isNew ? 'Створити кабінет' : 'Зберегти кабінет'}
          icon={Check}
          size="large"
          disabled={!ready}
          onPress={save}
        />
      </BottomBar>

      <LeaveSheet
        visible={sheet === 'leave'}
        subtitle="Зміни кабінету не збережені."
        onLeave={() => {
          setSheet(null);
          close();
        }}
        onStay={() => setSheet(null)}
      />
      {room && (
        <BottomSheet
          visible={sheet === 'hours'}
          onClose={() => setSheet(null)}
          title={`Змінити години кабінету «${room.name}»?`}
          subtitle={`Нові години: ${summary.hours}`}
        >
          {outside.length > 0 && <AffectedVisits visits={outside} withWeekday />}
          {outside.length > 0 ? (
            <Button label="Далі — вибрати новий час" size="large" onPress={moveOutside} />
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
            {procedures > 0 && (
              <Text>
                Для нових записів не можна буде вибрати {procedures}{' '}
                {pluralUk(procedures, ['послугу', 'послуги', 'послуг'])} цього кабінету.
              </Text>
            )}
            <Text>Кнопка «{room.name}» над записами дня зникне.</Text>
            {coming > 0 && (
              <Text>
                <Text weight="bold">
                  {coming} {pluralUk(coming, ['майбутній запис', 'майбутні записи', 'майбутніх записів'])}
                </Text>
                {pluralUk(coming, [' залишиться.', ' залишаться.', ' залишаться.'])}
              </Text>
            )}
            {unsaved && <Text weight="bold">{TYPED_LOST}</Text>}
          </SheetBox>
          <Button
            label={unsaved ? 'Приховати без цих змін' : 'Так, приховати'}
            variant="danger"
            size="large"
            onPress={() => setHidden(true)}
          />
          <Button label="Ні, залишити" variant="outline" size="large" onPress={() => setSheet(null)} />
        </BottomSheet>
      )}
      {room && (
        <BottomSheet
          visible={sheet === 'show'}
          onClose={() => setSheet(null)}
          title={`Показати кабінет «${room.name}»?`}
          subtitle={TYPED_LOST}
        >
          <Button label="Показати без цих змін" size="large" onPress={() => setHidden(false)} />
          <Button label="Ні, не показувати" variant="outline" size="large" onPress={() => setSheet(null)} />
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
