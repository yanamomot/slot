import { useState } from 'react';
import { View } from 'react-native';

import { useData } from '@/data/store';
import type { AddonPick } from '@/data/types';
import { addonExtra } from '@/format/addons';
import { useTheme } from '@/theme/theme';
import { CheckOption } from '@/ui/CheckOption';
import { Grid } from '@/ui/Grid';
import { Text } from '@/ui/Text';

import { addonRowsOf, withPicks } from './addons';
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
  /** The add-ons the visit has now (a move): the procedure `currentId` shows them as the visit keeps them. */
  keptAddons?: readonly AddonPick[];
  onToggleAddon?: (serviceId: string, addonId: string) => void;
};

/** The clinic's procedures grouped by room, two cards a row (2.3, 5.2). */
export const ServicePicker = ({
  selectedIds,
  onPress,
  mode,
  currentId,
  addonIds = {},
  keptAddons = [],
  onToggleAddon,
}: ServicePickerProps) => {
  const { rooms, services, serviceAddons } = useData();
  const { space } = useTheme();
  // Two cards a row, or one when a card is too narrow for its text (a large system font, a long name).
  const [columns, setColumns] = useState(COLUMNS);
  const rowsOf = (serviceId: string) =>
    addonRowsOf(serviceAddons, serviceId, serviceId === currentId ? keptAddons : []);
  const ticked = (serviceId: string) => rowsOf(serviceId).filter(({ id }) => (addonIds[serviceId] ?? []).includes(id));

  // A move keeps the visit's own procedure on offer, marked "зараз", even when it or its room has since
  // been hidden in the settings: otherwise nothing shows as chosen and it cannot be chosen back.
  const offered = (service: { id: string; hidden: boolean }) => !service.hidden || service.id === currentId;
  const currentRoomId = services.find(({ id }) => id === currentId)?.roomId;
  const groups = rooms
    .filter((room) => !room.hidden || room.id === currentRoomId)
    .map((room) => {
      const shown = services.filter((service) => service.roomId === room.id && offered(service));
      return (
        <View key={room.id} style={{ gap: space.md }}>
          <Text weight="bold" accessibilityRole="header" style={{ paddingTop: space.xs }}>
            {room.name}
          </Text>
          <Grid
            items={shown}
            columns={columns}
            gap="md"
            keyOf={({ id }) => id}
            // Right under the row of each picked procedure, its add-ons (2.3).
            renderAfterRow={(row) =>
              onToggleAddon &&
              row
                .filter(({ id }) => selectedIds.includes(id) && rowsOf(id).length > 0)
                .map((service) => (
                  <View key={service.id} style={{ gap: space.sm }}>
                    <Text variant="caption" weight="semibold" color="textMuted">
                      {`${service.name}: доповнення`}
                    </Text>
                    {rowsOf(service.id).map((addon) => (
                      <CheckOption
                        key={addon.id}
                        label={addon.name}
                        hint={addonExtra(addon.minutes, addon.priceKop)}
                        checked={(addonIds[service.id] ?? []).includes(addon.id)}
                        onPress={() => onToggleAddon(service.id, addon.id)}
                        accessibilityLabel={[
                          `${service.name}: ${addon.name}`,
                          addonExtra(addon.minutes, addon.priceKop),
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      />
                    ))}
                  </View>
                ))
            }
            renderItem={(service) => (
              <ServiceOption
                service={withPicks(service, ticked(service.id))}
                color={room.color}
                selected={selectedIds.includes(service.id)}
                single={mode === 'one'}
                current={service.id === currentId}
                onPress={() => onPress(service.id)}
                onCramped={() => setColumns(1)}
              />
            )}
          />
        </View>
      );
    });
  // One group over all rooms: a single choice is one across them.
  return (
    <View accessibilityRole={mode === 'one' ? 'radiogroup' : undefined} style={{ gap: space.md }}>
      {groups}
    </View>
  );
};
