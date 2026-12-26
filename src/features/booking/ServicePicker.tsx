import { useState } from 'react';
import { View } from 'react-native';

import { useData } from '@/data/store';
import { formatMinutes } from '@/format/date';
import { formatPrice } from '@/format/money';
import { joinWithDots } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { CheckOption } from '@/ui/CheckOption';
import { Grid } from '@/ui/Grid';
import { Text } from '@/ui/Text';

import { addonsOf, picksOf, withPicks } from './addons';
import { ServiceOption } from './ServiceOption';

const COLUMNS = 2;

export type ServicePickerProps = {
  selectedIds: readonly string[];
  onPress: (serviceId: string) => void;
  /** several: checkboxes (a new booking, 2.3); one: a single choice (a move, 5.2). */
  mode: 'several' | 'one';
  /** The procedure the visit has now, marked "зараз" (5.2). */
  currentId?: string;
  /** The add-ons ticked for each picked procedure, by service id: they show under the room. */
  addonIds?: Readonly<Record<string, readonly string[]>>;
  onToggleAddon?: (serviceId: string, addonId: string) => void;
};

/** "+10 хв · +400 ₴": what an add-on adds; null when it adds neither. */
const addedBy = (minutes: number | null, priceKop: number | null): string | undefined => {
  const parts = [
    ...(minutes === null ? [] : [`+${formatMinutes(minutes)}`]),
    ...(priceKop === null ? [] : [`+${formatPrice(priceKop)}`]),
  ];
  return parts.length > 0 ? joinWithDots(...parts) : undefined;
};

/** The clinic's procedures grouped by room, two cards a row (2.3, 5.2). */
export const ServicePicker = ({
  selectedIds,
  onPress,
  mode,
  currentId,
  addonIds = {},
  onToggleAddon,
}: ServicePickerProps) => {
  const { rooms, services, serviceAddons } = useData();
  const { space } = useTheme();
  // Two cards a row, or one when a card is too narrow for its text (a large system font, a long name).
  const [columns, setColumns] = useState(COLUMNS);

  return rooms
    .filter((room) => !room.hidden)
    .map((room) => {
      const shown = services.filter((service) => service.roomId === room.id && !service.hidden);
      // Under the room's cards, the add-ons of each of its picked procedures (2.3).
      const withAddons = onToggleAddon
        ? shown.filter(({ id }) => selectedIds.includes(id) && addonsOf(serviceAddons, id).length > 0)
        : [];
      return (
        <View key={room.id} accessibilityRole={mode === 'one' ? 'radiogroup' : undefined} style={{ gap: space.md }}>
          <Text weight="bold" style={{ paddingTop: space.xs }}>
            {room.name}
          </Text>
          <Grid
            items={shown}
            columns={columns}
            gap="md"
            keyOf={({ id }) => id}
            renderItem={(service) => (
              <ServiceOption
                service={withPicks(service, picksOf(serviceAddons, addonIds[service.id] ?? []))}
                color={room.color}
                selected={selectedIds.includes(service.id)}
                single={mode === 'one'}
                current={service.id === currentId}
                onPress={() => onPress(service.id)}
                onCramped={() => setColumns(1)}
              />
            )}
          />
          {withAddons.map((service) => (
            <View key={service.id} style={{ gap: space.sm }}>
              <Text variant="caption" weight="semibold" color="textMuted">
                {`${service.name}: доповнення`}
              </Text>
              {addonsOf(serviceAddons, service.id).map((addon) => (
                <CheckOption
                  key={addon.id}
                  label={addon.name}
                  hint={addedBy(addon.durationMin, addon.priceKop)}
                  checked={(addonIds[service.id] ?? []).includes(addon.id)}
                  onPress={() => onToggleAddon?.(service.id, addon.id)}
                  accessibilityLabel={`${service.name}: ${addon.name}`}
                />
              ))}
            </View>
          ))}
        </View>
      );
    });
};
