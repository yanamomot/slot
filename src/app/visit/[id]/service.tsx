import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { MOVE_STEPS } from '@/config';
import { useData } from '@/data/store';
import { addonRowsOf, toggleRow } from '@/features/booking/addons';
import { ServicePicker } from '@/features/booking/ServicePicker';
import { visitRow } from '@/features/day/dayView';
import { useMoveDraft } from '@/features/move/draft';
import { joinWithDots, shortNameOf } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';

// Step 1 of a move, "Перенести · процедура" (5.2): the same procedure, or another one.
const MoveService = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { draft, chooseService, setAddons } = useMoveDraft();
  const { space } = useTheme();
  const toastSpace = useToastSpace();
  const { appointment, patient } = visitRow(data, id);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Перенести · процедура"
        subtitle={joinWithDots(`Крок 1 з ${MOVE_STEPS}`, shortNameOf(patient.name))}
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
        <StepProgress step={1} total={MOVE_STEPS} />
        <Text variant="caption" color="textMuted">
          Залиште як є або виберіть іншу процедуру
        </Text>
        <ServicePicker
          selectedIds={[draft.serviceId]}
          onPress={chooseService}
          mode="one"
          currentId={appointment.serviceId}
          addonIds={{ [draft.serviceId]: draft.addons.map(({ id: addonId }) => addonId) }}
          keptAddons={appointment.addons}
          onToggleAddon={(serviceId, addonId) => {
            const kept = serviceId === appointment.serviceId ? appointment.addons : [];
            setAddons(toggleRow(addonRowsOf(data.serviceAddons, serviceId, kept), draft.addons, addonId));
          }}
        />
      </ScrollView>
      <BottomBar>
        <Button
          label="Далі — вибрати дату"
          size="large"
          onPress={() => router.push({ pathname: '/visit/[id]/time', params: { id } })}
        />
      </BottomBar>
    </View>
  );
};

export default MoveService;
