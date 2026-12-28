import { FlashList } from '@shopify/flash-list';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { byId, lookupIn } from '@/data/lookup';
import { useData } from '@/data/store';
import { resolvedText, useChange } from '@/features/settings/change';
import {
  cancelAllLabel,
  keptAction,
  recheckedResolutions,
  undecidedIds,
  withResolutions,
  type Resolution,
} from '@/features/settings/conflicts';
import { announceNewTime, TimeChange } from '@/features/settings/TimeChange';
import { useClinicSave } from '@/features/settings/useClinicSave';
import { staleText } from '@/features/booking/pick';
import { ToastSpacer } from '@/features/undo/ToastScroll';
import { dayKeyOf } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { capitalize } from '@/format/text';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
import { Check } from '@/ui/icons';
import { MediumListGap } from '@/ui/ListGap';
import { DisabledReason } from '@/ui/DisabledReason';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { NameRow } from '@/ui/NameRow';
import { RoomChip } from '@/ui/RoomChip';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

// "Перенести записи" (9.5, 10.6, 11.4): the visits a change of the settings leaves outside the
// schedule, each with the nearest free time; she can pick another time or cancel a visit, then saves
// the change and the moves at once and gets the list of whom to call, then "Відмінити" for all of it.
// She may keep it open while she calls, so a chosen time that went by or was taken since is asked again.
const Conflicts = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { change, resolutions, changed, resolve, browse, finish } = useChange();
  const saveOnce = useClinicSave('leave');
  const { space } = useTheme();
  // What each visit had before she chose to cancel it, for "Не скасовувати".
  const [beforeCancel, setBeforeCancel] = useState<Readonly<Record<string, Resolution['action']>>>({});
  const [leaving, setLeaving] = useState(false);
  // "Назад" after another time or a cancel was chosen asks before dropping them.
  const leave = () => {
    if (changed) setLeaving(true);
    else router.back();
  };
  useBackPress(leave);
  if (!change) {
    return <Redirect href="/settings" />;
  }

  // A long closure lists a hundred visits or more: each lookup goes through a map, not a search of all
  // records.
  const after = change.apply(data.clinic);
  const patientsById = byId(data.patients);
  const servicesById = byId(after.services);
  const roomsById = byId(after.rooms);
  const settled = recheckedResolutions(after, resolutions, data.now);
  const actions = new Map(settled.map(({ appointmentId, action }) => [appointmentId, action]));
  const rows = change.conflicts.map((appointment) => ({
    appointment,
    patient: lookupIn(patientsById, appointment.patientId, 'patient'),
    service: lookupIn(servicesById, appointment.serviceId, 'service'),
    room: lookupIn(roomsById, appointment.roomId, 'room'),
    action: actions.get(appointment.id),
  }));
  const undecided = undecidedIds(settled).length;
  const save = async () => {
    await saveOnce(
      (current) => withResolutions(change.apply(current), settled),
      (revert) => {
        finish({
          visits: change.conflicts,
          offer: { text: capitalize([...resolvedText(settled), change.done].join(', ')), detail: null },
          revert,
          returnTo: change.returnTo,
        });
        router.replace('/clinic/notify');
      },
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Перенести записи" subtitle={change.subtitle} onBack={leave} />
      {/* Only the cards on screen are drawn. */}
      <FlashList
        data={rows}
        extraData={beforeCancel}
        keyExtractor={({ appointment }) => appointment.id}
        renderItem={({ item: { appointment, patient, service, room, action } }) => (
          <Card style={{ padding: space.lg, gap: space.sm }}>
            <NameRow name={patient.name} />
            <RoomChip label={service.name} color={room.color} />
            <TimeChange from={appointment.startsAt} action={action ?? { kind: 'undecided' }} planned />
            {action?.kind === 'undecided' && action.stale && (
              <Text variant="caption" weight="bold" color="warningText">
                {staleText(action.stale.reason, action.stale.time)}
              </Text>
            )}
            <ButtonRow>
              <Button
                label="Інший час"
                accessibilityLabel={`Інший час: ${patient.name}`}
                variant="soft"
                onPress={() => {
                  browse(action?.kind === 'move' ? action.slot.day : dayKeyOf(appointment.startsAt));
                  router.push({ pathname: '/clinic/conflict-time', params: { id: appointment.id } });
                }}
              />
              {/* Only a choice until the save, so it can be taken back here. */}
              {action?.kind === 'cancel' ? (
                <Button
                  label="Не скасовувати"
                  accessibilityLabel={`Не скасовувати: ${patient.name}`}
                  variant="outline"
                  onPress={() => {
                    const kept = keptAction(
                      after,
                      settled,
                      appointment,
                      beforeCancel[appointment.id] ?? { kind: 'undecided' },
                      data.now,
                    );
                    resolve({ appointmentId: appointment.id, action: kept });
                    announceNewTime(appointment.startsAt, kept);
                  }}
                />
              ) : (
                <Button
                  label="Скасувати цей запис"
                  accessibilityLabel={`Скасувати цей запис: ${patient.name}`}
                  variant="dangerSoft"
                  onPress={() => {
                    setBeforeCancel((current) => ({ ...current, [appointment.id]: action ?? { kind: 'undecided' } }));
                    resolve({ appointmentId: appointment.id, action: { kind: 'cancel' } });
                    announceNewTime(appointment.startsAt, { kind: 'cancel' });
                  }}
                />
              )}
            </ButtonRow>
          </Card>
        )}
        ItemSeparatorComponent={MediumListGap}
        ListHeaderComponent={
          <Text color="textMuted" style={{ paddingBottom: space.md }}>
            Застосунок підібрав найближчий вільний час. Для кожного можна вибрати інший час або скасувати запис.
          </Text>
        }
        ListFooterComponent={
          <View style={{ paddingTop: space.md }}>
            <Banner tone="warning">
              <Text color="warningText">
                Не забудьте попередити пацієнтів — після збереження покажемо, кому подзвонити.
              </Text>
            </Banner>
            <ToastSpacer />
          </View>
        }
        contentContainerStyle={{ padding: space.lg, paddingTop: space.md }}
      />
      <BottomBar>
        {undecided > 0 && (
          <DisabledReason
            reason={`Без нового часу: ${countAppointments(undecided)}. Виберіть інший час або скасуйте.`}
          />
        )}
        <Button
          label={cancelAllLabel(settled, change.saveEnding) ?? change.saveLabel}
          icon={Check}
          size="large"
          disabled={undecided > 0}
          onPress={save}
        />
      </BottomBar>
      <LeaveSheet
        visible={leaving}
        subtitle="Вибрані часи й скасування не збережуться."
        onLeave={() => {
          setLeaving(false);
          router.back();
        }}
        onStay={() => setLeaving(false)}
      />
    </View>
  );
};

export default Conflicts;
