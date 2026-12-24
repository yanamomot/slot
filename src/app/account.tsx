import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useAuth, useSignedInEmail } from '@/features/auth/AuthProvider';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme, useThemePreference, type ThemePreference } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';

const THEMES: readonly { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Світла' },
  { value: 'dark', label: 'Темна' },
  { value: 'system', label: 'Як у телефоні' },
];

// "Акаунт" (12.1): who is signed in, whether everything is in the cloud, the theme and "Вийти" (12.2).
// The cloud lines stay as they are until sync arrives at stage 9; "Поки що вийти не можна" (13.12)
// and wiping the records from the phone on "Вийти" come with it.
const Account = () => {
  const router = useGuardedRouter();
  const { space } = useTheme();
  const { preference, setPreference } = useThemePreference();
  const [confirm, setConfirm] = useState(false);
  const { signOut } = useAuth();
  const email = useSignedInEmail();

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Акаунт" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}>
        <Card style={{ padding: space.lg }}>
          <Text variant="caption" weight="semibold" color="textMuted">
            Ви увійшли через Google
          </Text>
          <Text variant="emphasis" weight="bold">
            {email}
          </Text>
        </Card>
        <Banner tone="saved">
          <Text weight="bold" color="primaryText">
            Усе збережено в хмарі
          </Text>
          <Text variant="caption" color="primaryText">
            Останнє збереження в хмару — щойно
          </Text>
        </Banner>
        <Card style={{ padding: space.lg, gap: space.md }}>
          <Text weight="bold">Тема</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {THEMES.map(({ value, label }) => (
              <Button
                key={value}
                label={label}
                accessibilityLabel={preference === value ? `${label}, вибрано` : label}
                icon={preference === value ? Check : undefined}
                variant={preference === value ? 'picked' : 'outline'}
                onPress={() => setPreference(value)}
              />
            ))}
          </View>
        </Card>
      </ScrollView>
      <BottomBar>
        <Button label="Вийти з акаунта" variant="dangerSoft" size="large" onPress={() => setConfirm(true)} />
      </BottomBar>

      <BottomSheet visible={confirm} onClose={() => setConfirm(false)} title="Вийти з акаунта?">
        <SheetBox>
          <Text>
            Записи залишаться в хмарі, а з цього телефона зникнуть. Щоб знову їх побачити, увійдіть через Google — вони
            відновляться.
          </Text>
        </SheetBox>
        <Button
          label="Так, вийти"
          variant="danger"
          size="large"
          onPress={() => {
            setConfirm(false);
            // The gate of the root layout drops every screen of the app and opens the sign-in screen.
            void signOut();
          }}
        />
        <Button label="Ні, залишитись" variant="outline" size="large" onPress={() => setConfirm(false)} />
      </BottomSheet>
    </View>
  );
};

export default Account;
