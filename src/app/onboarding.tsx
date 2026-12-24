import { Check, Clock, Phone, SquareUser, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/AuthProvider';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { IconCircle } from '@/ui/IconCircle';
import { Text } from '@/ui/Text';

type Permission = 'contacts' | 'callLog' | 'callerId';

const PERMISSIONS: readonly { key: Permission; icon: LucideIcon; title: string; why: string }[] = [
  { key: 'contacts', icon: SquareUser, title: 'Контакти', why: 'Щоб вибрати людину з телефонної книги' },
  { key: 'callLog', icon: Clock, title: 'Журнал дзвінків', why: 'Щоб показати останні дзвінки' },
  { key: 'callerId', icon: Phone, title: 'Визначення номера', why: 'Щоб номер підставлявся сам під час дзвінка' },
];

const NONE_GRANTED: Record<Permission, boolean> = { contacts: false, callLog: false, callerId: false };

// "Дозволи" (1.2), right after a sign-in. The app works without any of them (the number is typed by
// hand), so "Продовжити" is always open; it opens the app through the gate of the root layout. The system requests arrive with the calls at the native stage; until then
// "Дозволити" only marks the row.
const Onboarding = () => {
  const { finishWelcome } = useAuth();
  const { colors, size, space } = useTheme();
  const insets = useSafeAreaInsets();
  const [granted, setGranted] = useState(NONE_GRANTED);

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
        <Text color="textMuted">Застосунку треба дозволити три речі. Це потрібно один раз.</Text>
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
              <Button
                label="Дозволити"
                accessibilityLabel={`Дозволити: ${title}`}
                onPress={() => setGranted((current) => ({ ...current, [key]: true }))}
              />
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
