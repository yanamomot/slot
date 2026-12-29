import { FlashList } from '@shopify/flash-list';
import { Redirect, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useClock } from '@/data/clock';
import { byId, lookupIn } from '@/data/lookup';
import { useData } from '@/data/store';
import { useUndo } from '@/data/undo';
import { resolvedText, useChange, useConflictList } from '@/features/settings/change';
import { cancelAllLabel, keptAction, undecidedIds, savedChoices, type Resolution } from '@/features/settings/conflicts';
import { announceNewTime, TimeChange } from '@/features/settings/TimeChange';
import { useClinicSave } from '@/features/settings/useClinicSave';
import { staleText } from '@/features/booking/pick';
import { ToastSpacer } from '@/features/undo/ToastScroll';
import { dayKeyOf } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { serviceLabel } from '@/format/addons';
import { capitalize } from '@/format/text';
import { useAnnounce } from '@/hooks/useAnnounce';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useSingleFlight } from '@/hooks/useSingleFlight';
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
// She may keep it open while she calls, so the list follows the records: a visit that sync brings into the
// time joins it, one that no longer conflicts leaves, and a chosen time that went by or was taken since is
// asked again.
const Conflicts = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { readNow } = useClock();
  const { change, changed, resolve, browse, finish } = useChange();
  const live = useConflictList();
  const { offerUndo } = useUndo();
  // The list as it was when the save began: the saved records have no conflicts left to show while the
  // screen leaves.
  const [saving, setSaving] = useState<typeof live>(null);
  // A save refused at the write (a chosen time passed or was taken) greys the button out under her finger.
  const [refused, setRefused] = useState(false);
  const once = useSingleFlight('leave');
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
  const list = saving ?? live;
  const undecided = list ? undecidedIds(list.resolutions).length : 0;
  const reason = `Без нового часу: ${countAppointments(undecided)}. Виберіть інший час або скасуйте.`;
  // After a refused save TalkBack says why, only while this screen is in front (not under "Інший час").
  const focused = useIsFocused();
  useAnnounce(refused && focused && undecided > 0 ? reason : null);
  if (!change || !list) {
    return <Redirect href="/settings" />;
  }

  // A long closure lists a hundred visits or more: each lookup goes through a map, not a search of all
  // records.
  const { after, conflicts, resolutions: settled } = list;
  const patientsById = byId(data.patients);
  const servicesById = byId(after.services);
  const roomsById = byId(after.rooms);
  const actions = new Map(settled.map(({ appointmentId, action }) => [appointmentId, action]));
  const rows = conflicts.map((appointment) => ({
    appointment,
    patient: lookupIn(patientsById, appointment.patientId, 'patient'),
    service: lookupIn(servicesById, appointment.serviceId, 'service'),
    room: lookupIn(roomsById, appointment.roomId, 'room'),
    action: actions.get(appointment.id),
  }));
  const none = rows.length === 0;
  const saveLabel = none ? capitalize(change.saveEnding) : change.saveLabel(rows.length);
  const save = () =>
    once(async () => {
      setSaving(list);
      let done = false;
      await saveOnce(
        // A retried save may come minutes after the tap: what has passed is judged at the save itself.
        (current) => savedChoices(current, change.apply, settled, change.since, readNow()),
        (revert) => {
          done = true;
          // Every visit left the list: no one to call, so it ends as a change with no conflicts does.
          if (none) {
            offerUndo({ text: capitalize(change.done), detail: null, undo: () => data.revertClinic(revert) });
            router.dismissTo(change.returnTo);
            return;
          }
          finish({
            visits: conflicts,
            offer: { text: capitalize([...resolvedText(settled), change.done].join(', ')), detail: null },
            revert,
            returnTo: change.returnTo,
          });
          router.replace('/clinic/notify');
        },
      );
      if (!done) {
        setSaving(null);
        setRefused(true);
      }
      return done;
    });

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Перенести записи"
        subtitle={none ? undefined : change.subtitle(rows.length)}
        onBack={leave}
      />
      {/* Only the cards on screen are drawn. */}
      <FlashList
        data={rows}
        extraData={beforeCancel}
        // FlashList holds the first card on screen in place by default: a new visit would appear above it.
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={({ appointment }) => appointment.id}
        renderItem={({ item: { appointment, patient, service, room, action } }) => (
          <Card style={{ padding: space.lg, gap: space.sm }}>
            <NameRow name={patient.name} />
            <RoomChip label={serviceLabel(service.name, appointment.addons)} color={room.color} />
            <TimeChange from={appointment.startsAt} action={action ?? { kind: 'undecided' }} planned />
            {action?.kind === 'undecided' && action.added && (
              <Text variant="caption" weight="bold" color="warningText">
                Новий запис у списку
              </Text>
            )}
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
            {none
              ? `Переносити вже нікого, але зміна ще не збережена. Натисніть «${saveLabel}» внизу.`
              : 'Застосунок підібрав найближчий вільний час. Для кожного можна вибрати інший час або скасувати запис.'}
          </Text>
        }
        ListFooterComponent={
          <View style={{ paddingTop: space.md }}>
            {!none && (
              <Banner tone="warning">
                <Text color="warningText">
                  Не забудьте попередити пацієнтів. Після збереження покажемо, кому подзвонити.
                </Text>
              </Banner>
            )}
            <ToastSpacer />
          </View>
        }
        contentContainerStyle={{ padding: space.lg, paddingTop: space.md }}
      />
      <BottomBar>
        {undecided > 0 && (
          <DisabledReason
            reason={reason}
            // Said by the announcement above instead: two channels would say it twice.
            live={!refused}
          />
        )}
        <Button
          label={cancelAllLabel(settled, change.saveEnding) ?? saveLabel}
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
