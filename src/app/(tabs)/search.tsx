import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/store';
import { parseQuery, searchPatients } from '@/features/search/search';
import { SearchResultCard } from '@/features/search/SearchResultCard';
import { dayKeyOf } from '@/format/date';
import { countPatients } from '@/format/plural';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { SearchField } from '@/ui/SearchField';
import { Text } from '@/ui/Text';

// Search (8.1, 8.3): find a person by surname or number, call them or book them again.
const SearchScreen = () => {
  const data = useData();
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');

  const query = parseQuery(text);
  const results = searchPatients(data, query);
  const today = dayKeyOf(data.now);

  const book = (patientId: string) =>
    router.push({ pathname: '/book/[day]/patient', params: { day: today, patientId } });
  // No one found: what she typed goes into the new booking, as the name or as the number.
  const bookNew = () =>
    router.push({
      pathname: '/book/[day]/patient',
      params: { day: today, ...(query.kind === 'phone' ? { phone: text.trim() } : { name: text.trim() }) },
    });

  return (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
      <View
        style={{
          backgroundColor: colors.surface,
          paddingTop: insets.top + space.lg,
          paddingHorizontal: space.lg,
          paddingBottom: space.lg,
          gap: space.md,
          borderBottomWidth: space.xxs,
          borderBottomColor: colors.border,
        }}
      >
        <Text variant="title" accessibilityRole="header">
          Пошук
        </Text>
        <SearchField
          value={text}
          onChangeText={setText}
          placeholder="Прізвище або номер"
          accessibilityLabel="Прізвище або телефон"
          autoFocus
        />
      </View>

      {query.kind === 'none' ? null : results.length > 0 ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.md }}>
          <Text variant="caption" weight="semibold" color="textMuted">
            Знайдено {countPatients(results.length)}
          </Text>
          {results.map((result) => (
            <SearchResultCard key={result.patient.id} result={result} onBook={() => book(result.patient.id)} />
          ))}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl }}>
          <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
            Нікого не знайдено
          </Text>
          <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
            Перевірте прізвище або номер, або запишіть цю людину як нового пацієнта
          </Text>
          <Button label="Записати нового пацієнта" icon={Plus} size="large" onPress={bookNew} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

export default SearchScreen;
