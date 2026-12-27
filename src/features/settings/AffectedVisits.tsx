import { serviceLabel } from '@/format/addons';
import { View } from 'react-native';

import { AFFECTED_VISITS_SHOWN } from '@/config';
import { useData } from '@/data/store';
import type { Appointment } from '@/data/types';
import { visitRow } from '@/features/day/dayView';
import { dayKeyOf, formatTime, formatWeekdayShort } from '@/format/date';
import { countAppointments } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { RoomChip } from '@/ui/RoomChip';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';

export type AffectedVisitsProps = {
  visits: readonly Appointment[];
  /** Several days are touched (new hours, closed days): each visit says its weekday. */
  withWeekday: boolean;
};

/** "⚠ На цей час уже є записи" in the sheet that asks before a settings change (10.5, 11.3). */
export const AffectedVisits = ({ visits, withWeekday }: AffectedVisitsProps) => {
  const data = useData();
  const { space } = useTheme();

  return (
    <SheetBox tone="warning">
      <Text variant="caption" weight="bold" color="warningText" accessibilityLabel="На цей час уже є записи:">
        ⚠ На цей час уже є записи:
      </Text>
      {visits.slice(0, AFFECTED_VISITS_SHOWN).map((visit) => {
        const { patient, service, room } = visitRow(data, visit.id);
        const weekday = formatWeekdayShort(dayKeyOf(visit.startsAt)).toLowerCase();
        return (
          <View key={visit.id} style={{ flexDirection: 'row', gap: space.md }}>
            <Text weight="bold" style={{ fontVariant: ['tabular-nums'] }}>
              {formatTime(visit.startsAt)}
            </Text>
            <View style={{ flex: 1, gap: space.xs }}>
              <Text>{withWeekday ? joinWithDots(patient.name, weekday) : patient.name}</Text>
              <RoomChip label={serviceLabel(service.name, visit.addons)} color={room.color} />
            </View>
          </View>
        );
      })}
      {visits.length > AFFECTED_VISITS_SHOWN && (
        <Text variant="caption" weight="semibold" color="warningText">
          і ще {countAppointments(visits.length - AFFECTED_VISITS_SHOWN)}
        </Text>
      )}
    </SheetBox>
  );
};
