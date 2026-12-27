import { Phone } from 'lucide-react-native';
import { Fragment } from 'react';
import { View } from 'react-native';

import { dial } from '@/features/calls/dial';
import { serviceLabel } from '@/format/addons';
import { formatMinutes, formatTime } from '@/format/date';
import { joinWithDots } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Card } from '@/ui/Card';
import { IconButton } from '@/ui/IconButton';
import { NameRow } from '@/ui/NameRow';
import { RoomChip } from '@/ui/RoomChip';
import { Text } from '@/ui/Text';

import type { TimeGroup } from './dayView';

export type TimeGroupCardProps = {
  group: TimeGroup;
  /** The visits going on now: highlighted, with the "ЗАРАЗ" badge and a larger time. */
  now: boolean;
  /** Visits of the booking just made: "✓ щойно додано" under them (2.7). */
  justAdded: ReadonlySet<string>;
};

/** The visits that start at one time, every room in one card (2.1). */
export const TimeGroupCard = ({ group, now, justAdded }: TimeGroupCardProps) => {
  const router = useGuardedRouter();
  const { colors, font, space, radius } = useTheme();

  // A visit just booked is outlined like the current one (2.7), so she sees where it landed.
  const added = group.rows.some(({ appointment }) => justAdded.has(appointment.id));

  return (
    <Card
      highlighted={now || added}
      style={{
        paddingTop: now ? space.md : space.sm,
        paddingBottom: space.sm,
        paddingLeft: space.lg,
        paddingRight: space.md,
        gap: space.xs,
      }}
    >
      {now && (
        <View
          style={{
            alignSelf: 'flex-start',
            backgroundColor: colors.primary,
            borderRadius: radius.xs,
            paddingHorizontal: space.sm,
            paddingVertical: space.xs,
          }}
        >
          <Text
            variant="caption"
            weight="bold"
            color="onPrimary"
            style={{
              letterSpacing: font.size.caption * font.letterSpacing.caps,
            }}
          >
            ЗАРАЗ
          </Text>
        </View>
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: space.md,
        }}
      >
        <Text variant={now ? 'time' : 'title'} style={{ paddingTop: space.md, fontVariant: ['tabular-nums'] }}>
          {formatTime(group.startsAt)}
        </Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          {group.rows.map(({ appointment, patient, service, room }, index) => (
            <Fragment key={appointment.id}>
              {index > 0 && (
                <View
                  style={{
                    height: space.hairline,
                    backgroundColor: colors.surfaceMuted,
                  }}
                />
              )}
              {/* The call button sits beside the name, so the chip below gets the full width. */}
              <View style={{ paddingBottom: space.sm, gap: space.xxs }}>
                <NameRow
                  name={patient.name}
                  onOpen={() => router.push({ pathname: '/visit/[id]', params: { id: appointment.id } })}
                  action={
                    <IconButton
                      icon={Phone}
                      accessibilityLabel={`Подзвонити: ${patient.name}`}
                      onPress={() => dial(patient.phoneE164)}
                    />
                  }
                />
                <RoomChip
                  label={joinWithDots(
                    serviceLabel(service.name, appointment.addons),
                    formatMinutes(appointment.durationMin),
                  )}
                  color={room.color}
                  roomName={room.name}
                />
                {justAdded.has(appointment.id) && (
                  <Text variant="caption" weight="bold" color="primaryText" accessibilityLabel="щойно додано">
                    ✓ щойно додано
                  </Text>
                )}
              </View>
            </Fragment>
          ))}
        </View>
      </View>
    </Card>
  );
};
