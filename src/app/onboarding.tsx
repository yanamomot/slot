import { Check, Clock, Phone, type LucideIcon } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/AuthProvider';
import { useCalls } from '@/features/calls/CallsProvider';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { IconCircle } from '@/ui/IconCircle';
import { Text } from '@/ui/Text';

type Permission = 'callLog' | 'callerId';

// No contacts row: Android's contact picker lends the one picked number without a permission.
const PERMISSIONS: readonly { key: Permission; icon: LucideIcon; title: string; why: string }[] = [
  { key: 'callLog', icon: Clock, title: 'Журнал дзвінків', why: 'Щоб показати останні дзвінки' },
  { key: 'callerId', icon: Phone, title: 'Визначення номера', why: 'Щоб номер підставлявся сам під час дзвінка' },
];

// "Дозволи" (1.2), right after a sign-in. The app works without any of them (the number is typed by
// hand), so "Продовжити" is always open; it opens the app through the gate of the root layout.
const Onboarding = () => {
  const { finishWelcome } = useAuth();
  const calls = useCalls();
  const { colors, size, space } = useTheme();
  const insets = useSafeAreaInsets();
  const granted: Record<Permission, boolean> = {
    callLog: calls.callLogAccess === 'granted',
    callerId: calls.callerIdOn === true,
  };
  const ask = (key: Permission) => {
    (key === 'callLog' ? calls.allowCallLog() : calls.allowCallerId()).catch((error: unknown) =>
      console.error(`Could not ask for ${key}`, error),
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.xl,
          paddingHorizontal: space.lg,
          paddingBottom: space.lg,
          gap: space.lg,
        }}
      >
        <Text variant="time" accessibilityRole="header">
          Кілька дозволів
        </Text>
        <Text color="textMuted">Застосунку треба дозволити дві речі. Це потрібно один раз.</Text>
        {PERMISSIONS.map(({ key, icon, title, why }) => (
          <Card key={key} style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <IconCircle icon={icon} />
            <View style={{ flex: 1 }}>
              <Text weight="bold">{title}</Text>
              <Text variant="caption" color="textMuted">
                {why}
              </Text>
            </View>
            {granted[key] ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                <Check size={size.iconSmall} color={colors.primaryText} />
                <Text variant="caption" weight="bold" color="primaryText">
                  Дозволено
                </Text>
              </View>
            ) : (
              <Button label="Дозволити" accessibilityLabel={`Дозволити: ${title}`} onPress={() => ask(key)} />
            )}
          </Card>
        ))}
      </ScrollView>
      <BottomBar>
        <Button label="Продовжити" size="large" onPress={finishWelcome} />
      </BottomBar>
    </View>
  );
};

export default Onboarding;
