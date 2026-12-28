import { FlashList } from '@shopify/flash-list';
import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { byId, lookupIn } from '@/data/lookup';
import { useData } from '@/data/store';
import { resolvedText, useChange } from '@/features/settings/change';
import { undecidedIds, withResolutions } from '@/features/settings/conflicts';
import { TimeChange } from '@/features/settings/TimeChange';
import { useClinicSave } from '@/features/settings/useClinicSave';
import { ToastSpacer } from '@/features/undo/ToastScroll';
import { dayKeyOf } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { capitalize } from '@/format/text';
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
import { NameRow } from '@/ui/NameRow';
import { RoomChip } from '@/ui/RoomChip';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

// "Перенести записи" (9.5, 10.6, 11.4): the visits a change of the settings leaves outside the
// schedule, each with the nearest free time; she can pick another time or cancel a visit, then saves
// the change and the moves at once and gets the list of whom to call, then "Відмінити" for all of it.
const Conflicts = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { change, resolutions, resolve, browse, finish } = useChange();
  const saveOnce = useClinicSave('leave');
  const { space } = useTheme();
  if (!change) {
    return <Redirect href="/settings" />;
  }
  // A long closure lists a hundred visits or more: each lookup goes through a map, not a search of all
  // records.
  const after = change.apply(data.clinic);
  const patientsById = byId(data.patients);
  const servicesById = byId(after.services);
  const roomsById = byId(after.rooms);
  const actions = new Map(resolutions.map(({ appointmentId, action }) => [appointmentId, action]));
  const rows = change.conflicts.map((appointment) => ({
    appointment,
    patient: lookupIn(patientsById, appointment.patientId, 'patient'),
    service: lookupIn(servicesById, appointment.serviceId, 'service'),
    room: lookupIn(roomsById, appointment.roomId, 'room'),
    action: actions.get(appointment.id),
  }));

  const undecided = undecidedIds(resolutions).length;
  const save = async () => {
    await saveOnce(
      (current) => withResolutions(change.apply(current), resolutions),
      (revert) => {
        finish({
          visits: change.conflicts,
          offer: { text: capitalize([...resolvedText(resolutions), change.done].join(', ')), detail: null },
          revert,
          returnTo: change.returnTo,
        });
        router.replace('/clinic/notify');
      },
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Перенести записи" subtitle={change.subtitle} onBack={() => router.back()} />
      {/* Only the cards on screen are drawn. */}
      <FlashList
        data={rows}
        keyExtractor={({ appointment }) => appointment.id}
        renderItem={({ item: { appointment, patient, service, room, action } }) => (
          <Card style={{ padding: space.lg, gap: space.sm }}>
            <NameRow name={patient.name} />
            <RoomChip label={service.name} color={room.color} />
            <TimeChange from={appointment.startsAt} action={action ?? { kind: 'undecided' }} />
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
              <Button
                label="Скасувати запис"
                accessibilityLabel={`Скасувати запис: ${patient.name}`}
                variant="dangerSoft"
                disabled={action?.kind === 'cancel'}
                disabledOn="surface"
                onPress={() => resolve({ appointmentId: appointment.id, action: { kind: 'cancel' } })}
              />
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
        <Button label={change.saveLabel} icon={Check} size="large" disabled={undecided > 0} onPress={save} />
      </BottomBar>
    </View>
  );
};

export default Conflicts;
