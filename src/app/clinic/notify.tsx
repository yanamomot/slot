import { FlashList } from '@shopify/flash-list';
import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { byId, lookupIn } from '@/data/lookup';
import { useData } from '@/data/store';
import { useUndo } from '@/data/undo';
import { dial } from '@/features/calls/dial';
import { useChange } from '@/features/settings/change';
import { outcomeOf } from '@/features/settings/conflicts';
import { TimeChange } from '@/features/settings/TimeChange';
import { ToastSpacer } from '@/features/undo/ToastScroll';
import { serviceLabel } from '@/format/addons';
import { formatPhone } from '@/format/phone';
import { countAppointments } from '@/format/plural';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Check, Phone } from '@/ui/icons';
import { MediumListGap } from '@/ui/ListGap';
import { NameRow } from '@/ui/NameRow';
import { RoomChip } from '@/ui/RoomChip';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

// Whom to call after "Перенести записи" is saved: every moved or cancelled visit with its number. Leaving
// goes back to the list the change was started from and only then offers "Відмінити", so its time does
// not run out while she is calling. The list stays until then, also when Android closes the app.
const Notify = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { offerUndo } = useUndo();
  const { saved, dismiss } = useChange();
  const { space } = useTheme();
  const done = () => {
    if (!saved) return;
    offerUndo({ ...saved.offer, undo: () => data.revertClinic(saved.revert) });
    dismiss();
    router.dismissTo(saved.returnTo);
  };
  useBackPress(done);
  if (!saved) {
    return <Redirect href="/settings" />;
  }
  // A long closure lists a hundred visits or more: each lookup goes through a map, not a search of all
  // records. A list kept across a restart may name a visit the records no longer hold.
  const visitsById = byId(data.appointments);
  const patientsById = byId(data.patients);
  const servicesById = byId(data.services);
  const roomsById = byId(data.rooms);
  const rows = saved.visits.flatMap((before) => {
    const appointment = visitsById.get(before.id);
    if (!appointment) return [];
    return [
      {
        before,
        appointment,
        patient: lookupIn(patientsById, appointment.patientId, 'patient'),
        service: lookupIn(servicesById, appointment.serviceId, 'service'),
        room: lookupIn(roomsById, appointment.roomId, 'room'),
      },
    ];
  });

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Попередьте пацієнтів" subtitle={countAppointments(rows.length)} onBack={done} />
      {/* A long closure moves a hundred visits or more: only the cards on screen are drawn. */}
      <FlashList
        data={rows}
        keyExtractor={({ before }) => before.id}
        renderItem={({ item: { before, appointment, patient, service, room } }) => (
          <Card style={{ padding: space.lg, gap: space.sm }}>
            <NameRow name={patient.name} />
            <RoomChip label={serviceLabel(service.name, appointment.addons)} color={room.color} />
            <TimeChange from={before.startsAt} action={outcomeOf(appointment)} />
            <Text>{formatPhone(patient.phoneE164)}</Text>
            <Button
              label="Подзвонити"
              accessibilityLabel={`Подзвонити: ${patient.name}`}
              icon={Phone}
              onPress={() => dial(patient.phoneE164)}
            />
          </Card>
        )}
        ItemSeparatorComponent={MediumListGap}
        ListFooterComponent={ToastSpacer}
        contentContainerStyle={{ padding: space.lg, paddingTop: space.md }}
      />
      <BottomBar>
        <Button label="Готово" icon={Check} size="large" onPress={done} />
      </BottomBar>
    </View>
  );
};

export default Notify;
