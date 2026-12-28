import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check, Plus } from '@/ui/icons';
import { useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';

import { NEW_SERVICE_DURATION_MIN, PRICE_MAX_DIGITS, SERVICE_MAX_HOURS, WHEEL_STEP_MIN } from '@/config';
import { changesFrom, type ClinicChange } from '@/data/clinicChange';
import { lookup } from '@/data/lookup';
import { useData } from '@/data/store';
import { useUndo } from '@/data/undo';
import type { Service } from '@/data/types';
import { useChange } from '@/features/settings/change';
import { comingVisits, conflictsOf } from '@/features/settings/conflicts';
import { addonDraftsOf, addonsOfDrafts, type AddonDraft } from '@/features/settings/addonDraft';
import {
  asksAboutBooked,
  serviceBlocker,
  withAddons,
  withLengthForBooked,
  withService,
} from '@/features/settings/service';
import { ServiceAddons } from '@/features/settings/ServiceAddons';
import { useClinicSave } from '@/features/settings/useClinicSave';
import { formatDuration, MINUTES_PER_HOUR } from '@/format/date';
import { KOPECKS_PER_HRYVNIA } from '@/format/money';
import { countAppointments, pluralUk } from '@/format/plural';
import { onlyDigits } from '@/format/text';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { DisabledReason } from '@/ui/DisabledReason';
import { FilterChip } from '@/ui/FilterChip';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { Wheel } from '@/ui/Wheel';
import { WheelCard } from '@/ui/WheelCard';
import { ToastScrollView } from '@/features/undo/ToastScroll';

const HOURS = Array.from({ length: SERVICE_MAX_HOURS + 1 }, (_, hour) => String(hour));
const MINUTES = Array.from({ length: MINUTES_PER_HOUR / WHEEL_STEP_MIN }, (_, step) => String(step * WHEEL_STEP_MIN));

/** Hiding or showing saves only that flag, so what is typed in the form goes. */
const TYPED_LOST = 'Зміни послуги, які ви ввели, не збережуться.';

// A procedure: new (9.2, id "new", maybe with the room it is added to) or changed (9.3). A new length
// asks whom it is for (9.4); hiding asks first (9.7). Old visits keep their price.
const ServiceEdit = () => {
  const router = useGuardedRouter();
  const { id, room } = useLocalSearchParams<{ id: string; room?: string }>();
  const data = useData();
  const { offerUndo } = useUndo();
  const { start } = useChange();
  const saveOnce = useClinicSave('leave');
  const { space } = useTheme();
  // The settings as the screen opened: the form starts from them, and a save writes what differs.
  const [base] = useState(() => data.clinic);
  const existing = base.services.find((item) => item.id === id);

  const [roomId, setRoomId] = useState<string | null>(
    existing?.roomId ?? base.rooms.find((item) => item.id === room)?.id ?? null,
  );
  const [name, setName] = useState(existing?.name ?? '');
  const [minutes, setMinutes] = useState(existing?.durationMin ?? NEW_SERVICE_DURATION_MIN);
  const [price, setPrice] = useState(existing ? String(existing.priceKop / KOPECKS_PER_HRYVNIA) : '');
  const [sheet, setSheet] = useState<'duration' | 'hide' | 'show' | 'leave' | null>(null);
  // A new procedure gets its id once: its add-ons point to it.
  const [serviceId] = useState(() => existing?.id ?? data.newId());
  const [addons, setAddons] = useState<AddonDraft[]>(() => addonDraftsOf(base.serviceAddons, serviceId));
  const [addedId, setAddedId] = useState<string | null>(null);
  // The rooms there were when she went to make a new one: the one that appears since is chosen.
  const [roomsBefore, setRoomsBefore] = useState<readonly string[] | null>(null);
  const newRoom = roomsBefore && data.rooms.find((item) => !roomsBefore.includes(item.id));
  if (newRoom) {
    setRoomsBefore(null);
    setRoomId(newRoom.id);
  }
  const typed = JSON.stringify([name.trim(), price, addons, minutes, roomId]);
  const [opened] = useState(typed);
  // A new procedure with only its room or length picked has nothing typed to lose.
  const unsaved = existing ? typed !== opened : name.trim() !== '' || price !== '' || addons.length > 0;

  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  const blocker = serviceBlocker({ roomId, name, durationMin: minutes, price, addons });
  const rooms = data.rooms.filter((item) => !item.hidden || item.id === roomId);
  const coming = existing ? comingVisits(data, data.now, ({ serviceId }) => serviceId === existing.id) : [];

  const edited = (): Service => {
    if (roomId === null) throw new Error('Save is enabled only with a room');
    return {
      id: serviceId,
      roomId,
      name: name.trim(),
      durationMin: minutes,
      priceKop: Number(price) * KOPECKS_PER_HRYVNIA,
      hidden: existing?.hidden ?? false,
    };
  };
  /** The procedure as typed, with its add-ons. */
  const asTyped = (): ClinicChange =>
    changesFrom(base, withAddons(withService(base, edited()), serviceId, addonsOfDrafts(addons, serviceId)));
  /** The change for the booked visits too: each of them takes the new length. */
  const forBooked = (): ClinicChange => {
    const typed = asTyped();
    const visitIds = new Set(coming.map(({ id: visitId }) => visitId));
    return (current) => {
      const next = typed(current);
      return withLengthForBooked(next, lookup(next.services, serviceId, 'service'), visitIds);
    };
  };
  const overlapping = sheet === 'duration' ? conflictsOf(data.clinic, forBooked()(data.clinic), data.now) : [];

  /** Leaves the screen only once the change is saved; otherwise «Не вдалося зберегти на телефоні» shows over it. */
  const saveAndClose = (change: ClinicChange) => saveOnce(change, () => router.back());
  const save = async () => {
    if (asksAboutBooked(existing, minutes, coming.length)) {
      setSheet('duration');
      return;
    }
    await saveAndClose(asTyped());
  };
  const saveForBooked = async () => {
    setSheet(null);
    const apply = forBooked();
    if (overlapping.length === 0) {
      await saveOnce(apply, (revert) => {
        offerUndo({ text: 'Тривалість змінено', detail: null, undo: () => data.revertClinic(revert) });
        router.back();
      });
      return;
    }
    start(
      {
        apply,
        conflicts: overlapping,
        returnTo: '/clinic/services',
        subtitle: `${countAppointments(overlapping.length)} ${pluralUk(overlapping.length, ['накладається', 'накладаються', 'накладаються'])}`,
        saveLabel: 'Перенести й зберегти',
        saveEnding: 'зберегти',
        done: 'тривалість змінено',
      },
      data.clinic,
      data.now,
    );
    router.push('/clinic/conflicts');
  };
  // Hiding or showing saves only the flag and closes the form, so with something typed its sheet says
  // in the button that the typed changes go.
  const setHidden = async (hidden: boolean) => {
    if (!existing) throw new Error('Only a saved procedure can be hidden');
    setSheet(null);
    await saveAndClose((current) => ({
      ...current,
      services: current.services.map((item) => (item.id === existing.id ? { ...item, hidden } : item)),
    }));
  };
  const leave = () => {
    if (unsaved) setSheet('leave');
    else router.back();
  };
  useBackPress(leave);
  const show = async () => {
    if (unsaved) setSheet('show');
    else await setHidden(false);
  };
  const people = new Set(coming.map(({ patientId }) => patientId)).size;

  // A link to a procedure that is not there (a stale or mistyped one).
  if (!existing && id !== 'new') return <Redirect href="/clinic/services" />;

  return (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
      <ScreenHeader title={existing ? 'Змінити послугу' : 'Нова послуга'} onBack={leave} />
      <ToastScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}
      >
        <View style={{ gap: space.sm }}>
          <Text variant="caption" weight="semibold" color="textMuted">
            Кабінет
          </Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {rooms.map((item) => (
              <FilterChip
                key={item.id}
                label={item.name}
                selected={item.id === roomId}
                checkWhenSelected
                onPress={() => setRoomId(item.id)}
              />
            ))}
          </View>
          <Button
            label="Новий кабінет"
            icon={Plus}
            variant="dashed"
            style={{ alignSelf: 'flex-start' }}
            onPress={() => {
              setRoomsBefore(data.rooms.map((item) => item.id));
              router.push({ pathname: '/clinic/room/[id]', params: { id: 'new' } });
            }}
          />
        </View>
        <TextField label="Назва" value={name} onChangeText={setName} capitalize="sentences" />
        <View style={{ gap: space.sm }}>
          <Text variant="caption" weight="semibold" color="textMuted">
            Тривалість
          </Text>
          <WheelCard>
            <Wheel
              values={HOURS}
              value={String(hours)}
              onChange={(value) => setMinutes(Number(value) * MINUTES_PER_HOUR + rest)}
              accessibilityLabel="Години"
            />
            <Text color="textMuted">год</Text>
            <Wheel
              values={MINUTES}
              value={String(rest)}
              onChange={(value) => setMinutes(hours * MINUTES_PER_HOUR + Number(value))}
              accessibilityLabel="Хвилини"
            />
            <Text color="textMuted">хв</Text>
          </WheelCard>
        </View>
        <TextField
          label={existing ? 'Ціна, ₴ — для нових записів' : 'Ціна, ₴'}
          value={price}
          onChangeText={(text) => setPrice(onlyDigits(text))}
          maxLength={PRICE_MAX_DIGITS}
          numeric
        />
        <ServiceAddons
          addons={addons}
          addedId={addedId}
          onChange={(index, next) => setAddons(addons.map((item, at) => (at === index ? next : item)))}
          onAdd={() => {
            const added = data.newId();
            setAddons([...addons, { id: added, name: '', minutes: '', price: '' }]);
            setAddedId(added);
          }}
          onRemove={(index) => setAddons(addons.filter((_, at) => at !== index))}
        />
        {existing && (
          <View style={{ gap: space.xs }}>
            {existing.hidden ? (
              <Button label="Показати послугу" variant="soft" onPress={show} />
            ) : (
              <Button label="Приховати послугу" variant="dangerSoft" onPress={() => setSheet('hide')} />
            )}
            {!existing.hidden && (
              <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
                Уже записані пацієнти залишаться
              </Text>
            )}
          </View>
        )}
      </ToastScrollView>
      <BottomBar>
        {blocker !== null && <DisabledReason reason={blocker} />}
        <Button label="Зберегти послугу" icon={Check} size="large" disabled={blocker !== null} onPress={save} />
      </BottomBar>
      <LeaveSheet
        visible={sheet === 'leave'}
        subtitle="Зміни послуги не збережені."
        onLeave={() => {
          setSheet(null);
          router.back();
        }}
        onStay={() => setSheet(null)}
      />

      {existing && (
        <BottomSheet
          visible={sheet === 'duration'}
          onClose={() => setSheet(null)}
          title={`${name.trim()} тепер ${formatDuration(minutes)}`}
        >
          <SheetBox>
            <Text>
              Уже записані пацієнти — по {formatDuration(existing.durationMin)}.
              {overlapping.length > 0 && (
                <>
                  {' '}
                  Якщо змінити і їм, <Text weight="bold">{countAppointments(overlapping.length)}</Text>
                  {overlapping.length === 1 ? ' почне' : ' почнуть'} накладатися на наступні.
                </>
              )}
            </Text>
          </SheetBox>
          <Button
            label="Змінити лише для нових записів"
            size="large"
            onPress={async () => {
              setSheet(null);
              await saveAndClose(asTyped());
            }}
          />
          <Button
            label={
              overlapping.length > 0 ? 'Змінити й для записаних — далі вибрати новий час' : 'Змінити й для записаних'
            }
            variant="primaryOutline"
            size="large"
            onPress={saveForBooked}
          />
          <Button label="Повернутись" variant="muted" onPress={() => setSheet(null)} />
        </BottomSheet>
      )}
      {existing && (
        <BottomSheet
          visible={sheet === 'hide'}
          onClose={() => setSheet(null)}
          title={`Приховати послугу «${existing.name}»?`}
        >
          <SheetBox>
            <Text>Її більше не можна буде вибрати для нових записів.</Text>
            {people > 0 && (
              <Text>
                <Text weight="bold">
                  {people} {pluralUk(people, ['людина', 'людини', 'людей'])}
                </Text>
                {pluralUk(people, [
                  ' вже записана на неї наперед — її записи залишаться.',
                  ' вже записані на неї наперед — їхні записи залишаться.',
                  ' вже записані на неї наперед — їхні записи залишаться.',
                ])}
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
      {existing && (
        <BottomSheet
          visible={sheet === 'show'}
          onClose={() => setSheet(null)}
          title={`Показати послугу «${existing.name}»?`}
          subtitle={TYPED_LOST}
        >
          <Button label="Показати без цих змін" size="large" onPress={() => setHidden(false)} />
          <Button label="Ні, не показувати" variant="outline" size="large" onPress={() => setSheet(null)} />
        </BottomSheet>
      )}
    </KeyboardAvoidingView>
  );
};

export default ServiceEdit;
