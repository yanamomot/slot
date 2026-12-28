import { ScrollView, View } from 'react-native';

import { BOOKING_STEPS } from '@/config';
import { useBookingDraft } from '@/features/booking/draft';
import { ServicePicker } from '@/features/booking/ServicePicker';
import { countProcedures } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { DisabledReason } from '@/ui/DisabledReason';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

// Step 2 of a new booking, "Які процедури?" (2.3): one or several procedures, grouped by room.
const ServicesStep = () => {
  const router = useGuardedRouter();
  const { draft, toggleService, toggleAddon } = useBookingDraft();
  const { space } = useTheme();
  const toastSpace = useToastSpace();
  const count = draft.serviceIds.length;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Які послуги?"
        subtitle={joinWithDots(`Крок 2 з ${BOOKING_STEPS}`, draft.name.trim())}
        onBack={() => router.back()}
      />
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: space.lg + toastSpace,
          gap: space.md,
        }}
      >
        <StepProgress step={2} total={BOOKING_STEPS} />
        <Text variant="caption" color="textMuted">
          Можна вибрати одну або кілька
        </Text>
        <ServicePicker
          selectedIds={draft.serviceIds}
          onPress={toggleService}
          mode="several"
          addonIds={draft.addonIds}
          onToggleAddon={toggleAddon}
        />
      </ScrollView>
      <BottomBar>
        {count === 0 && <DisabledReason reason="Виберіть хоча б одну послугу" />}
        <Button
          label={count > 0 ? joinWithDots('Далі — час', countProcedures(count)) : 'Далі — час'}
          size="large"
          disabled={count === 0}
          onPress={() => router.push({ pathname: '/book/[day]/time', params: { day: draft.day } })}
        />
      </BottomBar>
    </View>
  );
};

export default ServicesStep;
