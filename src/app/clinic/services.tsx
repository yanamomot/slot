import { Plus } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import { useData } from '@/data/store';
import { hoursSummary } from '@/features/settings/hoursText';
import { ServiceRow } from '@/features/settings/ServiceRow';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';

// The rooms with their procedures (9.1), opened from Settings. A hidden room or procedure stays in the
// list, in full colour with the label "Приховано", so it can be shown again from its editor.
const ServicesScreen = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { colors, size, space } = useTheme();

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Послуги й кабінети" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.sm }}>
        {data.rooms.map((room) => {
          const summary = hoursSummary(
            data.workingHours.filter(({ roomId }) => roomId === room.id),
            data.dailyBreaks.find(({ roomId }) => roomId === room.id),
          );
          return (
            <View key={room.id} style={{ gap: space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.xs }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Змінити кабінет: ${room.name}`}
                  onPress={() => router.push({ pathname: '/clinic/room/[id]', params: { id: room.id } })}
                  android_ripple={{ color: colors.primarySoft }}
                  style={{ flex: 1, minHeight: size.control, justifyContent: 'center' }}
                >
                  <Text weight="bold">{room.name}</Text>
                  <Text variant="caption" weight={room.hidden ? 'bold' : undefined} color="textMuted">
                    {room.hidden ? 'Приховано' : summary.hours}
                  </Text>
                </Pressable>
                {!room.hidden && (
                  <Button
                    label="+ послуга"
                    variant="soft"
                    accessibilityLabel={`Нова послуга: ${room.name}`}
                    onPress={() =>
                      router.push({ pathname: '/clinic/service/[id]', params: { id: 'new', room: room.id } })
                    }
                  />
                )}
              </View>
              {data.services
                .filter(({ roomId }) => roomId === room.id)
                .map((service) => (
                  <ServiceRow
                    key={service.id}
                    service={service}
                    color={room.color}
                    onPress={() => router.push({ pathname: '/clinic/service/[id]', params: { id: service.id } })}
                  />
                ))}
            </View>
          );
        })}
        <Button
          label="Новий кабінет"
          icon={Plus}
          variant="dashed"
          onPress={() => router.push({ pathname: '/clinic/room/[id]', params: { id: 'new' } })}
        />
      </ScrollView>
    </View>
  );
};

export default ServicesScreen;
