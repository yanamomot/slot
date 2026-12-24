import { useState } from 'react';
import { View } from 'react-native';

import { useData } from '@/data/store';
import { useTheme } from '@/theme/theme';
import { Grid } from '@/ui/Grid';
import { Text } from '@/ui/Text';

import { ServiceOption } from './ServiceOption';

const COLUMNS = 2;

export type ServicePickerProps = {
  selectedIds: readonly string[];
  onPress: (serviceId: string) => void;
  /** several: checkboxes (a new booking, 2.3); one: a single choice (a move, 5.2). */
  mode: 'several' | 'one';
  /** The procedure the visit has now, marked "зараз" (5.2). */
  currentId?: string;
};

/** The clinic's procedures grouped by room, two cards a row (2.3, 5.2). */
export const ServicePicker = ({ selectedIds, onPress, mode, currentId }: ServicePickerProps) => {
  const { rooms, services } = useData();
  const { space } = useTheme();
  // Two cards a row, or one when a card is too narrow for its text (a large system font, a long name).
  const [columns, setColumns] = useState(COLUMNS);

  return rooms
    .filter((room) => !room.hidden)
    .map((room) => (
      <View key={room.id} accessibilityRole={mode === 'one' ? 'radiogroup' : undefined} style={{ gap: space.md }}>
        <Text weight="bold" style={{ paddingTop: space.xs }}>
          {room.name}
        </Text>
        <Grid
          items={services.filter((service) => service.roomId === room.id && !service.hidden)}
          columns={columns}
          gap="md"
          keyOf={({ id }) => id}
          renderItem={(service) => (
            <ServiceOption
              service={service}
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
    ));
};
