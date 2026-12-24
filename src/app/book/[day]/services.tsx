import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOOKING_STEPS } from '@/config';
import { useBookingDraft } from '@/features/booking/draft';
import { ServicePicker } from '@/features/booking/ServicePicker';
import { countProcedures } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

// Step 2 of a new booking, "Які процедури?" (2.3): one or several procedures, grouped by room.
const ServicesStep = () => {
  const { draft, toggleService } = useBookingDraft();
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  const count = draft.serviceIds.length;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Які процедури?"
        subtitle={joinWithDots(`Крок 2 з ${BOOKING_STEPS}`, draft.name.trim())}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}>
        <StepProgress step={2} total={BOOKING_STEPS} />
        <Text variant="caption" color="textMuted">
          Можна вибрати одну або кілька
        </Text>
        <ServicePicker selectedIds={draft.serviceIds} onPress={toggleService} mode="several" />
      </ScrollView>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: insets.bottom + space.xl }}>
        <Button
          label={count > 0 ? joinWithDots('Далі — час', countProcedures(count)) : 'Далі — час'}
          size="large"
          disabled={count === 0}
          onPress={() => router.push({ pathname: '/book/[day]/time', params: { day: draft.day } })}
        />
      </View>
    </View>
  );
};

export default ServicesStep;
