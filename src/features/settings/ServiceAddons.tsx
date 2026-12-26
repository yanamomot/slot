import { ADDON_MINUTES_MAX_DIGITS, PRICE_MAX_DIGITS } from '@/config';
import { Plus } from 'lucide-react-native';
import { View } from 'react-native';

import { onlyDigits } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';

import { addonNameMissing, type AddonDraft } from './addonDraft';

export type ServiceAddonsProps = {
  addons: readonly AddonDraft[];
  /** The row just added with "+ Доповнення": the cursor goes to its name. */
  addedId: string | null;
  onChange: (index: number, draft: AddonDraft) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
};

/** "Доповнення" of a procedure on its settings screen (9.2, 9.3): each one's name, extra minutes and
 * price, and "+ Доповнення". Saved with the procedure. */
export const ServiceAddons = ({ addons, addedId, onChange, onAdd, onRemove }: ServiceAddonsProps) => {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" weight="semibold" color="textMuted">
        Доповнення
      </Text>
      {addons.length > 0 && (
        <Text variant="caption" color="textMuted">
          Хвилини й ціна додаються до послуги. Їх можна не заповнювати.
        </Text>
      )}
      {addons.map((item, index) => (
        <Card key={item.id} style={{ padding: space.md, gap: space.md }}>
          <TextField
            label="Назва"
            accessibilityLabel={`Доповнення ${index + 1}: назва`}
            autoFocus={item.id === addedId}
            value={item.name}
            onChangeText={(name) => onChange(index, { ...item, name })}
            capitalize="sentences"
            error={addonNameMissing(item) ? 'Напишіть назву доповнення' : undefined}
          />
          {/* Two equal halves: both labels are short enough for half a phone at the largest font. */}
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ flex: 1 }}>
              <TextField
                label="Хвилини"
                accessibilityLabel={`Доповнення ${index + 1}: хвилини`}
                value={item.minutes}
                onChangeText={(text) => onChange(index, { ...item, minutes: onlyDigits(text) })}
                numeric
                maxLength={ADDON_MINUTES_MAX_DIGITS}
              />
            </View>
            <View style={{ flex: 1 }}>
              <TextField
                label="Ціна, ₴"
                accessibilityLabel={`Доповнення ${index + 1}: ціна`}
                value={item.price}
                onChangeText={(text) => onChange(index, { ...item, price: onlyDigits(text) })}
                numeric
                maxLength={PRICE_MAX_DIGITS}
              />
            </View>
          </View>
          <Button
            label="Прибрати"
            variant="muted"
            style={{ alignSelf: 'flex-start' }}
            accessibilityLabel={item.name.trim() === '' ? 'Прибрати доповнення' : `Прибрати: ${item.name.trim()}`}
            onPress={() => onRemove(index)}
          />
        </Card>
      ))}
      <Button
        label="Доповнення"
        icon={Plus}
        variant="dashed"
        accessibilityLabel="Додати доповнення"
        style={{ alignSelf: 'flex-start' }}
        onPress={onAdd}
      />
    </View>
  );
};
