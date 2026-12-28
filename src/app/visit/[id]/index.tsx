import { useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight, Phone } from '@/ui/icons';
import { useRef, useState } from 'react';
import { ScrollView, View, type ViewInstance } from 'react-native';

import { useData } from '@/data/store';
import { useUndo } from '@/data/undo';
import { canChange } from '@/data/visit';
import { addonsOf } from '@/features/booking/addons';
import { dial } from '@/features/calls/dial';
import { visitRow } from '@/features/day/dayView';
import { MarkPill } from '@/features/day/MarkPill';
import { MarkSheet } from '@/features/day/MarkSheet';
import { useHint } from '@/features/hints/useHint';
import { useMoveDraft } from '@/features/move/draft';
import { useLeaveVisit } from '@/features/move/useLeaveVisit';
import { serviceLabel } from '@/format/addons';
import { dayKeyOf, formatMinutes, formatShortDate, formatTime } from '@/format/date';
import { formatPhone } from '@/format/phone';
import { joinWithDots, surnameOf } from '@/format/text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useSingleFlight } from '@/hooks/useSingleFlight';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
import { DisabledReason } from '@/ui/DisabledReason';
import { Hint } from '@/ui/Hint';
import { NameRow } from '@/ui/NameRow';
import { RoomChip } from '@/ui/RoomChip';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';

// The visit card (5.1): everything about one visit and what can be done with it. A visit of a day
// gone by is only looked at and marked (row 7); a cancelled one (from the search history) only shown.
// A visit the patient came to has happened, so it can no longer be moved or cancelled.
const VisitCard = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { offerUndo } = useUndo();
  const { space } = useTheme();
  const toastSpace = useToastSpace();
  const bottomSpace = useBottomSpace();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [changingMark, setChangingMark] = useState(false);
  // A second "Так, скасувати" would find a visit that can no longer be cancelled.
  const once = useSingleFlight();
  const actionsRef = useRef<ViewInstance>(null);

  const row = visitRow(data, id);
  const { appointment, patient, service, room } = row;
  const day = dayKeyOf(appointment.startsAt);
  const today = dayKeyOf(data.now);
  const when = joinWithDots(formatTime(appointment.startsAt), formatShortDate(day));
  const active = appointment.status === 'active';
  const started = new Date(appointment.startsAt).getTime() <= new Date(data.now).getTime();
  const attended = appointment.attended;
  const { startMove, from } = useMoveDraft();
  const leaveVisit = useLeaveVisit();
  const hasAddons = addonsOf(data.serviceAddons, service.id).length > 0;
  const changeable = canChange(appointment, data.now);
  // The hint speaks of «Перенести» and «Скасувати запис», so it waits for a visit that offers them.
  const hint = useHint('visit', changeable);
  // Why «Перенести» and «Скасувати запис» are not there on a visit that is still booked.
  const lockedReason =
    !active || changeable
      ? null
      : day < today
        ? 'Запис минулого дня не можна перенести чи скасувати.'
        : 'Пацієнт уже прийшов, тому запис не можна перенести чи скасувати. Якщо це помилка, натисніть позначку «Прийшов» і виберіть «Прибрати позначку».';

  const cancel = () =>
    once(async () => {
      setConfirmCancel(false);
      const previous = await data.cancel(appointment.id);
      if (!previous) return false;
      offerUndo({
        text: `Запис ${surnameOf(patient.name)} скасовано`,
        detail: null,
        undo: () => data.restore(previous),
      });
      leaveVisit(from === 'reminders' ? '/reminders' : { pathname: '/', params: { date: day } });
      return true;
    });

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Запис" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: bottomSpace + toastSpace, gap: space.md }}>
        {!active && (
          <Banner tone="warning">
            <Text weight="bold" color="warningText">
              Запис скасовано
            </Text>
          </Banner>
        )}
        <Card style={{ padding: space.lg, gap: space.sm }}>
          <Text variant="title" style={{ fontVariant: ['tabular-nums'] }}>
            {when}
          </Text>
          <RoomChip
            label={joinWithDots(serviceLabel(service.name, appointment.addons), formatMinutes(appointment.durationMin))}
            color={room.color}
          />
        </Card>
        <Card style={{ padding: space.lg, gap: space.sm }}>
          <NameRow
            name={patient.name}
            size="large"
            action={
              <Button
                label="Змінити ім’я чи номер"
                variant="soft"
                onPress={() => router.push({ pathname: '/visit/[id]/patient', params: { id } })}
              />
            }
          />
          <Text>{formatPhone(patient.phoneE164)}</Text>
        </Card>
        <View ref={actionsRef} collapsable={false}>
          <ButtonRow>
            <Button label="Подзвонити" icon={Phone} size="large" onPress={() => dial(patient.phoneE164)} />
            {changeable && (
              <Button
                label="Перенести"
                icon={ArrowLeftRight}
                variant="primaryOutline"
                size="large"
                onPress={() => {
                  // A move begins from the visit as it is, not from one begun earlier and left.
                  startMove(appointment.addons);
                  router.push({ pathname: '/visit/[id]/service', params: { id } });
                }}
              />
            )}
          </ButtonRow>
        </View>
        {(!active || attended === false) && (
          <Button
            label="Записати знову"
            size="large"
            onPress={() =>
              router.push({ pathname: '/book/[day]/patient', params: { day: today, again: appointment.id } })
            }
          />
        )}
        {active && (hasAddons || appointment.addons.length > 0) && (
          // Not only while the visit can be moved: a biopsy is often decided during the procedure.
          <Button
            label={appointment.addons.length > 0 ? 'Змінити доповнення' : 'Додати доповнення'}
            variant="soft"
            size="large"
            onPress={() => router.push({ pathname: '/visit/[id]/addons', params: { id } })}
          />
        )}
        {active && started && (
          <Card style={{ padding: space.md, gap: space.sm }}>
            <Text variant="caption" weight="semibold" color="textMuted">
              {day === today ? 'Сьогодні: пацієнт прийшов?' : 'Пацієнт прийшов?'}
            </Text>
            {/* The same look as on the day: two actions while unmarked, then the mark that opens the choice. */}
            {attended === null ? (
              <ButtonRow>
                <Button label="Прийшов" onPress={() => data.setAttended(appointment.id, true)} />
                <Button label="Не прийшов" variant="outline" onPress={() => data.setAttended(appointment.id, false)} />
              </ButtonRow>
            ) : (
              // As small as its label, not a bar across the card.
              <View style={{ alignItems: 'flex-start' }}>
                <MarkPill
                  label={attended ? 'Прийшов' : 'Не прийшов'}
                  tone={attended ? 'good' : 'bad'}
                  accessibilityLabel={`Змінити позначку: ${patient.name}, ${attended ? 'прийшов' : 'не прийшов'}`}
                  onPress={() => setChangingMark(true)}
                />
              </View>
            )}
          </Card>
        )}
        {changeable && <Button label="Скасувати запис" variant="dangerSoft" onPress={() => setConfirmCancel(true)} />}
        {lockedReason !== null && <DisabledReason reason={lockedReason} />}
      </ScrollView>
      <BottomSheet visible={confirmCancel} onClose={() => setConfirmCancel(false)} title="Скасувати запис?">
        <SheetBox>
          <Text variant="emphasis" weight="bold">
            {patient.name}
          </Text>
          <Text>{joinWithDots(formatShortDate(day), formatTime(appointment.startsAt))}</Text>
          <Text variant="caption" color="textMuted">
            {serviceLabel(service.name, appointment.addons)}
          </Text>
        </SheetBox>
        <Button label="Так, скасувати" variant="danger" size="large" onPress={cancel} />
        <Button label="Ні, залишити" variant="outline" size="large" onPress={() => setConfirmCancel(false)} />
      </BottomSheet>
      <MarkSheet
        row={changingMark ? row : null}
        onSetAttended={(_, mark) => data.setAttended(appointment.id, mark)}
        onClose={() => setChangingMark(false)}
      />
      <Hint
        visible={hint.visible}
        target={actionsRef}
        title="Тут усе про один запис"
        body="Щоб вибрати інший день чи час, натисніть «Перенести». Кнопка «Скасувати запис» унизу. «Подзвонити» відкриває набір номера."
        onDismiss={hint.dismiss}
      />
    </View>
  );
};

export default VisitCard;
