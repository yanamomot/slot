import { Redirect } from 'expo-router';
import { Check, Phone } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { useData } from '@/data/store';
import { useUndo } from '@/data/undo';
import { dial } from '@/features/calls/dial';
import { visitRow } from '@/features/day/dayView';
import { useChange } from '@/features/settings/change';
import { outcomeOf } from '@/features/settings/conflicts';
import { TimeChange } from '@/features/settings/TimeChange';
import { serviceLabel } from '@/format/addons';
import { formatPhone } from '@/format/phone';
import { countAppointments } from '@/format/plural';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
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
  // A list kept across a restart may name a visit the records no longer hold.
  const visits = saved.visits.filter((before) => data.appointments.some(({ id }) => id === before.id));

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Попередьте пацієнтів" subtitle={countAppointments(visits.length)} onBack={done} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}>
        {visits.map((before) => {
          const { appointment, patient, service, room } = visitRow(data, before.id);
          return (
            <Card key={before.id} style={{ padding: space.lg, gap: space.sm }}>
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
          );
        })}
      </ScrollView>
      <BottomBar>
        <Button label="Готово" icon={Check} size="large" onPress={done} />
      </BottomBar>
    </View>
  );
};

export default Notify;
