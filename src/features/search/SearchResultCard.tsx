import { serviceLabel } from '@/format/addons';
import { Phone, Plus } from 'lucide-react-native';
import { View } from 'react-native';

import { useData } from '@/data/store';
import { dial } from '@/features/calls/dial';
import { formatShortDate, formatTime } from '@/format/date';
import { formatPhone } from '@/format/phone';
import { joinWithDots } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
import { RoomChip } from '@/ui/RoomChip';
import { Text } from '@/ui/Text';

import { visitsOf, type SearchResult, type SearchVisit } from './search';
import { Tappable } from '@/ui/Tappable';

export type SearchResultCardProps = {
  result: SearchResult;
  onBook: () => void;
};

/** One person found (8.1): name and number, "Подзвонити" and "Записати", then the visits. */
export const SearchResultCard = ({ result, onBook }: SearchResultCardProps) => {
  const { space } = useTheme();
  const data = useData();
  const { patient, appointments } = result;
  const visits = visitsOf(data, appointments);

  return (
    <Card style={{ paddingTop: space.lg, paddingHorizontal: space.lg, paddingBottom: space.xs, gap: space.md }}>
      <View style={{ gap: space.xxs }}>
        <Text variant="emphasis" weight="bold">
          {patient.name}
        </Text>
        <Text variant="caption" color="textMuted">
          {formatPhone(patient.phoneE164)}
        </Text>
      </View>
      <ButtonRow>
        <Button
          label="Подзвонити"
          icon={Phone}
          variant="soft"
          accessibilityLabel={`Подзвонити: ${patient.name}`}
          onPress={() => dial(patient.phoneE164)}
        />
        <Button label="Записати" icon={Plus} accessibilityLabel={`Записати: ${patient.name}`} onPress={onBook} />
      </ButtonRow>
      <View>
        {visits.map((visit) => (
          <SearchVisitRow key={visit.appointment.id} visit={visit} />
        ))}
      </View>
    </Card>
  );
};

/** A visit under a person found: grey once over, struck through and marked when cancelled; any
 * opens its card (5.1). */
const SearchVisitRow = ({ visit }: { visit: SearchVisit }) => {
  const router = useGuardedRouter();
  const { colors, radius, size, space } = useTheme();
  const { appointment, service, room, day, past, cancelled } = visit;
  const date = formatShortDate(day);
  const time = formatTime(appointment.startsAt);
  const tone = past || cancelled ? 'textMuted' : 'text';
  const struck = cancelled ? ({ textDecorationLine: 'line-through' } as const) : undefined;

  return (
    <Tappable
      accessibilityRole="link"
      accessibilityLabel={joinWithDots(
        date,
        time,
        serviceLabel(service.name, appointment.addons),
        ...(cancelled ? ['скасовано'] : []),
      )}
      accessibilityHint="Відкриває запис"
      onPress={() => router.push({ pathname: '/visit/[id]', params: { id: appointment.id } })}
      style={{
        minHeight: size.control,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: space.md,
        rowGap: space.xs,
        paddingVertical: space.sm,
        borderTopWidth: space.hairline,
        borderTopColor: colors.surfaceMuted,
      }}
    >
      <Text weight="semibold" color={tone} style={struck}>
        {date}
      </Text>
      <Text weight="bold" color={tone} style={struck}>
        {time}
      </Text>
      {cancelled ? (
        <View
          style={{
            backgroundColor: colors.dangerSoft,
            borderRadius: radius.full,
            paddingHorizontal: space.sm,
            paddingVertical: space.xxs,
          }}
        >
          <Text variant="caption" weight="semibold" color="dangerText">
            скасовано
          </Text>
        </View>
      ) : (
        <RoomChip label={serviceLabel(service.name, appointment.addons)} color={room.color} />
      )}
    </Tappable>
  );
};
