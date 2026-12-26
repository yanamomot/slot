import { useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { pickOf } from '@/data/addons';
import { useData } from '@/data/store';
import type { AddonPick, Appointment } from '@/data/types';
import { withAddonPicks } from '@/data/visit';
import { addonsOf, sameAddons } from '@/features/booking/addons';
import { visitRow } from '@/features/day/dayView';
import { addonsChangeOutcome } from '@/features/move/addonsChange';
import { useMoveDraft } from '@/features/move/draft';
import { addonExtra } from '@/format/addons';
import { dayKeyOf, formatMinutes, formatTime } from '@/format/date';
import { formatPrice } from '@/format/money';
import { joinWithDots, lowerFirst, shortNameOf } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { CheckOption } from '@/ui/CheckOption';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';

// The add-ons of a booked visit (the add-ons design, "Changing add-ons on a visit"): any visit not
// cancelled, a past one too. A future visit that no longer fits its time offers a move or saving anyway.
const VisitAddons = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { setAddons } = useMoveDraft();
  const { space } = useTheme();
  const { appointment, patient, service } = visitRow(data, id);
  const [picks, setPicks] = useState<readonly AddonPick[]>(appointment.addons);
  const [overlapping, setOverlapping] = useState<readonly Appointment[] | null>(null);

  // The visit's own add-ons as it keeps them (an add-on edited or hidden since included, so it can be
  // taken off and ticked back), then the procedure's others as they are now.
  const offered = addonsOf(data.serviceAddons, service.id).map(
    (addon) => appointment.addons.find(({ id: pickId }) => pickId === addon.id) ?? pickOf(addon),
  );
  const rows = [
    ...offered,
    ...appointment.addons.filter((pick) => !offered.some(({ id: rowId }) => rowId === pick.id)),
  ];
  const total = withAddonPicks(appointment, picks);
  const toggle = (row: AddonPick) =>
    setPicks((current) =>
      current.some(({ id: pickId }) => pickId === row.id)
        ? current.filter(({ id: pickId }) => pickId !== row.id)
        : rows.filter((item) => item === row || current.some(({ id: pickId }) => pickId === item.id)),
    );

  const save = async (anyway: boolean) => {
    const outcome = addonsChangeOutcome(data.clinic, appointment, picks, data.now);
    if (outcome.kind === 'doesNotFit' && !anyway) {
      setOverlapping(outcome.overlapping);
      return;
    }
    setOverlapping(null);
    const previous = await data.changeAddons(appointment.id, picks);
    if (!previous) return;
    data.offerUndo({ text: 'Доповнення змінено', detail: null, undo: () => data.restore(previous) });
    // Back to the visit's day, as a cancel or a move: the undo toast lives there.
    router.dismissTo({ pathname: '/', params: { date: dayKeyOf(appointment.startsAt) } });
  };
  // The longer visit goes to a new time: step 2 of a move, with these add-ons.
  const moveInstead = () => {
    setOverlapping(null);
    setAddons(picks);
    router.replace({ pathname: '/visit/[id]/time', params: { id } });
  };
  const next = overlapping?.find((item) => item.id !== appointment.id);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Доповнення"
        subtitle={joinWithDots(shortNameOf(patient.name), service.name)}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.sm }}>
        {rows.map((row) => (
          <CheckOption
            key={row.id}
            label={row.name}
            hint={addonExtra(row.minutes, row.priceKop)}
            checked={picks.some((pick) => pick.id === row.id)}
            onPress={() => toggle(row)}
          />
        ))}
      </ScrollView>
      <BottomBar>
        <Text style={{ textAlign: 'center' }}>
          Стане:{' '}
          <Text weight="bold">{joinWithDots(formatMinutes(total.durationMin), formatPrice(total.priceKop))}</Text>
        </Text>
        <Button
          label="Зберегти"
          icon={Check}
          size="large"
          disabled={sameAddons(picks, appointment.addons)}
          onPress={() => save(false)}
        />
      </BottomBar>

      <BottomSheet visible={overlapping !== null} onClose={() => setOverlapping(null)} title="Не вміщається в час">
        <SheetBox>
          <Text>
            З доповненнями {lowerFirst(service.name)} триватиме{' '}
            <Text weight="bold">{formatMinutes(total.durationMin)}</Text>
            {next
              ? ` і накладеться на запис о ${formatTime(next.startsAt)}.`
              : ' і вийде на перерву або за кінець робочого дня.'}
          </Text>
        </SheetBox>
        <Button label="Перенести на інший час" size="large" onPress={moveInstead} />
        <Button label="Зберегти все одно" variant="primaryOutline" size="large" onPress={() => save(true)} />
        <Button label="Повернутись" variant="muted" onPress={() => setOverlapping(null)} />
      </BottomSheet>
    </View>
  );
};

export default VisitAddons;
