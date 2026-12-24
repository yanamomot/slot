import { Link } from 'expo-router';
import { Lock, Plus, UserRound } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DEMO_ACCOUNT_EMAIL } from '@/data/demo';
import { useData } from '@/data/store';
import { hoursSummary } from '@/features/settings/hoursText';
import { ServiceRow } from '@/features/settings/ServiceRow';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NavRow } from '@/ui/NavRow';
import { Text } from '@/ui/Text';

// Settings (9.1): closing time, the account, and the rooms with their procedures. A hidden room or
// procedure stays in the list, in full colour with the label "Приховано", so it can be shown again
// from its editor.
// In development builds it also links to the UI kit.
const SettingsScreen = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { colors, size, space } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1 }}>
      <View
        style={{
          backgroundColor: colors.surface,
          paddingTop: insets.top + space.lg,
          paddingHorizontal: space.lg,
          paddingBottom: space.md,
          borderBottomWidth: space.hairline,
          borderBottomColor: colors.border,
        }}
      >
        <Text variant="time" accessibilityRole="header">
          Налаштування
        </Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.sm }}>
        <Card>
          <NavRow
            icon={Lock}
            title="Закрити день або час"
            detail="Вихідний, відпустка, свято"
            onPress={() => router.push('/clinic/close')}
          />
          <View style={{ height: space.hairline, backgroundColor: colors.border, marginHorizontal: space.lg }} />
          <NavRow icon={UserRound} title="Акаунт" detail={DEMO_ACCOUNT_EMAIL} onPress={() => router.push('/account')} />
        </Card>

        <Text variant="caption" weight="bold" color="textMuted" style={{ paddingTop: space.sm }}>
          ПОСЛУГИ Й КАБІНЕТИ
        </Text>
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

        {__DEV__ && (
          <Link href="/dev/ui-kit" asChild>
            <Pressable
              android_ripple={{ color: colors.primarySoft }}
              style={{ minHeight: size.control, justifyContent: 'center' }}
            >
              <Text weight="semibold" color="primaryText">
                UI kit (dev only)
              </Text>
            </Pressable>
          </Link>
        )}
      </ScrollView>
    </View>
  );
};

export default SettingsScreen;
