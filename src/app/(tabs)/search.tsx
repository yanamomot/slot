import { FlashList } from '@shopify/flash-list';
import { Plus } from '@/ui/icons';
import { useDeferredValue, useMemo, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SEARCH_MIN_DIGITS } from '@/config';
import { useData } from '@/data/store';
import { parseQuery, searchPatients } from '@/features/search/search';
import { SearchResultCard } from '@/features/search/SearchResultCard';
import { dayKeyOf } from '@/format/date';
import { countPatients, pluralUk } from '@/format/plural';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { MediumListGap } from '@/ui/ListGap';
import { SearchField } from '@/ui/SearchField';
import { Text } from '@/ui/Text';

// Search (8.1, 8.3): find a person by surname or number, call them or book them again.
const SearchScreen = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { colors, space } = useTheme();
  const toastSpace = useToastSpace();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');

  // Looking through the whole base lags behind the typing instead of holding the keyboard up. By hand, as
  // React Compiler does not cache it: the urgent render of each letter would search the old text again.
  const deferred = useDeferredValue(text);
  const { query, results } = useMemo(() => {
    const query = parseQuery(deferred);
    return { query, results: searchPatients(data, query) };
  }, [data, deferred]);
  const today = dayKeyOf(data.now);

  const book = (patientId: string) =>
    router.push({ pathname: '/book/[day]/patient', params: { day: today, patientId } });
  // No one found: what she typed goes into the new booking, as the name or as the number.
  const bookNew = () =>
    router.push({
      pathname: '/book/[day]/patient',
      params: { day: today, ...(parseQuery(text).kind === 'phone' ? { phone: text.trim() } : { name: text.trim() }) },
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
          borderBottomWidth: space.hairline,
          borderBottomColor: colors.border,
        }}
      >
        <Text variant="time" accessibilityRole="header">
          Пошук
        </Text>
        <SearchField
          value={text}
          onChangeText={setText}
          placeholder="Прізвище, ім’я або номер"
          accessibilityLabel="Прізвище, ім’я або телефон"
          autoFocus
        />
      </View>

      {query.kind === 'none' ? (
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center', padding: space.xl }}>
          Знайдіть пацієнта, щоб подзвонити, записати знову або відкрити його записи
        </Text>
      ) : query.kind === 'short' ? (
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center', padding: space.xl }}>
          Введіть щонайменше {SEARCH_MIN_DIGITS} {pluralUk(SEARCH_MIN_DIGITS, ['цифру', 'цифри', 'цифр'])} номера
        </Text>
      ) : results.length > 0 ? (
        // A short query can match a large part of the base, so only the cards on screen are drawn.
        <FlashList
          data={results}
          // FlashList holds the first card on screen in place by default: better matches would appear above it.
          maintainVisibleContentPosition={{ disabled: true }}
          keyExtractor={(result) => result.patient.id}
          renderItem={({ item }) => <SearchResultCard result={item} onBook={() => book(item.patient.id)} />}
          ListHeaderComponent={
            <Text
              variant="caption"
              weight="semibold"
              color="textMuted"
              accessibilityLiveRegion="polite"
              style={{ paddingBottom: space.md }}
            >
              Знайдено {countPatients(results.length)}
            </Text>
          }
          ItemSeparatorComponent={MediumListGap}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: space.lg, paddingBottom: space.lg + toastSpace }}
        />
      ) : (
        // Scrolls when a large font and the keyboard leave no room for all of it.
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.md,
            padding: space.xl,
            paddingBottom: space.xl + toastSpace,
          }}
        >
          <Text variant="emphasis" weight="bold" style={{ textAlign: 'center' }}>
            Нікого не знайдено
          </Text>
          <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
            Перевірте прізвище або номер, або запишіть цю людину як нового пацієнта
          </Text>
          <Button label="Записати нового пацієнта" icon={Plus} size="large" onPress={bookNew} />
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
};

export default SearchScreen;
