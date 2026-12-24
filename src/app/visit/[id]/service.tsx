import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MOVE_STEPS } from '@/config';
import { useData } from '@/data/store';
import { ServicePicker } from '@/features/booking/ServicePicker';
import { visitRow } from '@/features/day/dayView';
import { useMoveDraft } from '@/features/move/draft';
import { joinWithDots, shortNameOf } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

// Step 1 of a move, "Перенести · процедура" (5.2): the same procedure, or another one.
const MoveService = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { draft, chooseService } = useMoveDraft();
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  const { appointment, patient } = visitRow(data, id);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Перенести · процедура"
        subtitle={joinWithDots(`Крок 1 з ${MOVE_STEPS}`, shortNameOf(patient.name))}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}>
        <StepProgress step={1} total={MOVE_STEPS} />
        <Text variant="caption" color="textMuted">
          Залиште як є або виберіть іншу процедуру
        </Text>
        <ServicePicker
          selectedIds={[draft.serviceId]}
          onPress={chooseService}
          mode="one"
          currentId={appointment.serviceId}
        />
      </ScrollView>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: insets.bottom + space.xl }}>
        <Button
          label="Далі — вибрати дату"
          size="large"
          onPress={() => router.push({ pathname: '/visit/[id]/time', params: { id } })}
        />
      </View>
    </View>
  );
};

export default MoveService;
