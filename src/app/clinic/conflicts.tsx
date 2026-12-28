import { Redirect } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { lookup } from '@/data/lookup';
import { useData } from '@/data/store';
import { resolvedText, useChange } from '@/features/settings/change';
import { keptAction, undecidedIds, withResolutions, type Resolution } from '@/features/settings/conflicts';
import { TimeChange } from '@/features/settings/TimeChange';
import { useClinicSave } from '@/features/settings/useClinicSave';
import { dayKeyOf } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { capitalize } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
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
  const toastSpace = useToastSpace();
  // What each visit had before she chose to cancel it, for "Не скасовувати".
  const [beforeCancel, setBeforeCancel] = useState<Readonly<Record<string, Resolution['action']>>>({});
  if (!change) {
    return <Redirect href="/settings" />;
  }

  const after = change.apply(data.clinic);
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
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: space.lg + toastSpace,
          gap: space.md,
        }}
      >
        <Text color="textMuted">
          Застосунок підібрав найближчий вільний час. Для кожного можна вибрати інший час або скасувати запис.
        </Text>
        {change.conflicts.map((appointment) => {
          const patient = lookup(data.patients, appointment.patientId, 'patient');
          const service = lookup(after.services, appointment.serviceId, 'service');
          const room = lookup(after.rooms, appointment.roomId, 'room');
          const action = resolutions.find(({ appointmentId }) => appointmentId === appointment.id)?.action;
          const day = dayKeyOf(appointment.startsAt);
          return (
            <Card key={appointment.id} style={{ padding: space.lg, gap: space.sm }}>
              <NameRow name={patient.name} />
              <RoomChip label={service.name} color={room.color} />
              <TimeChange from={appointment.startsAt} action={action ?? { kind: 'undecided' }} planned />
              <ButtonRow>
                <Button
                  label="Інший час"
                  accessibilityLabel={`Інший час: ${patient.name}`}
                  variant="soft"
                  onPress={() => {
                    browse(action?.kind === 'move' ? action.slot.day : day);
                    router.push({ pathname: '/clinic/conflict-time', params: { id: appointment.id } });
                  }}
                />
                {/* Only a choice until the save, so it can be taken back here. */}
                {action?.kind === 'cancel' ? (
                  <Button
                    label="Не скасовувати"
                    accessibilityLabel={`Не скасовувати: ${patient.name}`}
                    variant="outline"
                    onPress={() =>
                      resolve({
                        appointmentId: appointment.id,
                        action: keptAction(
                          after,
                          resolutions,
                          appointment,
                          beforeCancel[appointment.id] ?? { kind: 'undecided' },
                          data.now,
                        ),
                      })
                    }
                  />
                ) : (
                  <Button
                    label="Скасувати цей запис"
                    accessibilityLabel={`Скасувати цей запис: ${patient.name}`}
                    variant="dangerSoft"
                    onPress={() => {
                      setBeforeCancel((current) => ({ ...current, [appointment.id]: action ?? { kind: 'undecided' } }));
                      resolve({ appointmentId: appointment.id, action: { kind: 'cancel' } });
                    }}
                  />
                )}
              </ButtonRow>
            </Card>
          );
        })}
        <Banner tone="warning">
          <Text color="warningText">
            Не забудьте попередити пацієнтів — після збереження покажемо, кому подзвонити.
          </Text>
        </Banner>
      </ScrollView>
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
