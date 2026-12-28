import { Calendar } from 'lucide-react-native';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { IconCircle } from '@/ui/IconCircle';
import { Text } from '@/ui/Text';

export type FirstRunProps = {
  /** A room is there already: only the procedures are left to add. */
  hasRoom: boolean;
  onOpenSettings: () => void;
};

/** The day before there is any procedure to book (13.1): where to start. */
export const FirstRun = ({ hasRoom, onOpenSettings }: FirstRunProps) => {
  const { space } = useTheme();
  return (
    <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl }}>
      <IconCircle icon={Calendar} size="large" />
      <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
        {hasRoom ? 'Кабінет створено. Тепер додайте послуги' : 'Спершу додайте кабінет і послуги'}
      </Text>
      <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
        Наприклад, «Ендоскопія» з годинами роботи і послугами «Гастроскопія», «Колоноскопія». Після цього можна
        записувати пацієнтів.
      </Text>
      <Button
        label={hasRoom ? 'Відкрити налаштування' : 'Додати кабінет'}
        size="large"
        onPress={onOpenSettings}
        style={{ marginTop: space.sm }}
      />
    </View>
  );
};
