import { Plus } from '@/ui/icons';
import { useRef } from 'react';
import { ScrollView, View, type ViewInstance } from 'react-native';

import { useData } from '@/data/store';
import { useHint } from '@/features/hints/useHint';
import { hoursSummary } from '@/features/settings/hoursText';
import { ServiceRow } from '@/features/settings/ServiceRow';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Hint } from '@/ui/Hint';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';
import { Tappable } from '@/ui/Tappable';

// The rooms with their services (9.1), opened from Settings. A hidden room or procedure stays in the
// list, in full colour with the label "Приховано", so it can be shown again from its editor.
const ServicesScreen = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { size, space } = useTheme();
  const toastSpace = useToastSpace();
  const bottomSpace = useBottomSpace();
  // The hint points at the first procedure, whose row is what «Змінити» opens (14.3).
  const firstService = data.rooms
    .map((room) => data.services.find(({ roomId }) => roomId === room.id))
    .find((service) => service !== undefined);
  const firstServiceRef = useRef<ViewInstance>(null);
  const hint = useHint('clinic', firstService !== undefined);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Послуги й кабінети" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: bottomSpace + toastSpace,
          gap: space.sm,
        }}
      >
        {data.rooms.map((room) => {
          const summary = hoursSummary(
            data.workingHours.filter(({ roomId }) => roomId === room.id),
            data.dailyBreaks.filter(({ roomId }) => roomId === room.id),
          );
          return (
            <View key={room.id} style={{ gap: space.sm }}>
              {/* «+ послуга» goes under the room when they do not fit in one line (a large phone font):
                  flexBasis 'auto' measures the room's name and hours at their full width first. */}
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: space.md,
                  paddingTop: space.xs,
                }}
              >
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel={`Змінити кабінет: ${room.name}, ${room.hidden ? 'Приховано' : summary.hours}`}
                  onPress={() => router.push({ pathname: '/clinic/room/[id]', params: { id: room.id } })}
                  style={{
                    flexGrow: 1,
                    flexShrink: 1,
                    flexBasis: 'auto',
                    minHeight: size.control,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                  }}
                >
                  <View style={{ flexGrow: 1, flexShrink: 1 }}>
                    <Text weight="bold">{room.name}</Text>
                    <Text variant="caption" weight={room.hidden ? 'bold' : undefined} color="textMuted">
                      {room.hidden ? 'Приховано' : summary.hours}
                    </Text>
                  </View>
                  {/* The room row opens its name, colour and hours; it names the room, so the hint's «Змінити» stays the
                      service rows' word. */}
                  <Text variant="caption" weight="semibold" color="primaryText">
                    Змінити кабінет
                  </Text>
                </Tappable>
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
                  <View
                    key={service.id}
                    ref={service.id === firstService?.id ? firstServiceRef : undefined}
                    collapsable={false}
                  >
                    <ServiceRow
                      service={service}
                      color={room.color}
                      addonCount={
                        data.clinic.serviceAddons.filter((item) => item.serviceId === service.id && !item.hidden).length
                      }
                      onPress={() => router.push({ pathname: '/clinic/service/[id]', params: { id: service.id } })}
                    />
                  </View>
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
      <Hint
        visible={hint.visible}
        target={firstServiceRef}
        title="Ваші кабінети й послуги"
        body="Натисніть «Змінити», щоб поміняти ціну чи тривалість. «+ послуга» додає нову послугу в кабінет."
        onDismiss={hint.dismiss}
      />
    </View>
  );
};

export default ServicesScreen;
