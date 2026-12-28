import { FlashList } from '@shopify/flash-list';
import { Redirect } from 'expo-router';
import { useState } from 'react';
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
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CheckOption } from '@/ui/CheckOption';
import { Check, Phone } from '@/ui/icons';
import { MediumListGap } from '@/ui/ListGap';
import { NameRow } from '@/ui/NameRow';
import { RoomChip } from '@/ui/RoomChip';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

// Whom to call after "Перенести записи" is saved: every moved or cancelled visit with its number and a
// mark "Подзвонили". "Готово" goes back to the list the change was started from and only then offers
// "Відмінити", so its time does not run out while she is calling. The list stays until then, also when
// Android closes the app. It cannot be opened again, so "Назад" asks before closing it.
const Notify = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { offerUndo } = useUndo();
  const { saved, dismiss, markCalled } = useChange();
  const { space } = useTheme();
  const [closing, setClosing] = useState(false);
  const done = () => {
    if (!saved) return;
    offerUndo({ ...saved.offer, undo: () => data.revertClinic(saved.revert) });
    dismiss();
    router.dismissTo(saved.returnTo);
  };
  const ask = () => setClosing(true);
  useBackPress(ask);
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

  const called = new Set(saved.called);
  const calledCount = rows.filter(({ before }) => called.has(before.id)).length;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Попередьте пацієнтів" subtitle={`Подзвонили ${calledCount} з ${rows.length}`} onBack={ask} />
      {/* A long closure moves a hundred visits or more: only the cards on screen are drawn. */}
      <FlashList
        data={rows}
        extraData={saved.called}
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
            <CheckOption
              label="Подзвонили"
              accessibilityLabel={`Подзвонили: ${patient.name}`}
              checked={called.has(before.id)}
              onPress={() => markCalled(before.id)}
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
      <BottomSheet
        visible={closing}
        onClose={() => setClosing(false)}
        title="Закрити список дзвінків?"
        subtitle="Він більше не відкриється."
      >
        <Button label="Так, закрити" variant="danger" size="large" onPress={done} />
        <Button label="Ні, залишити" variant="outline" size="large" onPress={() => setClosing(false)} />
      </BottomSheet>
    </View>
  );
};

export default Notify;
