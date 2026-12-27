import { Redirect } from 'expo-router';
import { ArrowRight, Check } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { lookup } from '@/data/lookup';
import { useData } from '@/data/store';
import { resolvedText, useChange } from '@/features/settings/change';
import { undecidedIds, withResolutions } from '@/features/settings/conflicts';
import { dayKeyOf, formatShortDate, formatTime, formatWeekdayShort } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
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

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// "Перенести записи" (9.5, 10.6, 11.4): the visits a change of the settings leaves outside the
// schedule, each with the nearest free time; she can pick another time or cancel a visit, then saves
// the change and the moves at once. The toast offers "Відмінити" for all of it.
const Conflicts = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { change, resolutions, resolve, browse } = useChange();
  const { colors, size, space } = useTheme();
  if (!change) {
    return <Redirect href="/settings" />;
  }

  const after = change.apply(data.clinic);
  const undecided = undecidedIds(resolutions).length;
  const save = async () => {
    const undo = await data.changeClinic((current) => withResolutions(change.apply(current), resolutions));
    if (!undo) return;
    data.offerUndo({
      text: capitalize([...resolvedText(resolutions), change.done].join(', ')),
      detail: null,
      undo,
    });
    router.dismissTo(change.returnTo);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Перенести записи" subtitle={change.subtitle} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}>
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
              <NameRow name={patient.name} action={<RoomChip label={service.name} color={room.color} />} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
                <Text color="textMuted" style={{ textDecorationLine: 'line-through' }}>
                  {formatWeekdayShort(day)} {formatTime(appointment.startsAt)}
                </Text>
                <ArrowRight size={size.iconSmall} color={colors.textMuted} />
                {action?.kind === 'move' ? (
                  <Text weight="bold">
                    {action.slot.day === day ? formatWeekdayShort(day) : formatShortDate(action.slot.day)}{' '}
                    {action.slot.time}
                  </Text>
                ) : action?.kind === 'cancel' ? (
                  <Text weight="bold" color="dangerText">
                    скасовано
                  </Text>
                ) : (
                  <Text weight="bold" color="warningText">
                    немає вільного часу
                  </Text>
                )}
              </View>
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
                <Button
                  label="Скасувати запис"
                  accessibilityLabel={`Скасувати запис: ${patient.name}`}
                  variant="dangerSoft"
                  disabled={action?.kind === 'cancel'}
                  onPress={() => resolve({ appointmentId: appointment.id, action: { kind: 'cancel' } })}
                />
              </ButtonRow>
            </Card>
          );
        })}
        <Banner tone="warning">
          <Text color="warningText">
            Не забудьте попередити пацієнтів — біля кожного буде кнопка «Подзвонити» в його записі.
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
