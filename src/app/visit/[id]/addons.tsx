import { useLocalSearchParams } from 'expo-router';
import { Check } from '@/ui/icons';
import { useState } from 'react';
import { View } from 'react-native';

import { useData } from '@/data/store';
import { useUndo } from '@/data/undo';
import type { AddonPick } from '@/data/types';
import { withAddonPicks } from '@/data/visit';
import { addonRowsOf, sameAddons, toggleRow } from '@/features/booking/addons';
import { visitRow } from '@/features/day/dayView';
import { addonsChangeOutcome, type AddonsClash } from '@/features/move/addonsChange';
import { useMoveDraft } from '@/features/move/draft';
import { useLeaveVisit } from '@/features/move/useLeaveVisit';
import { whyClosed } from '@/features/move/whyClosed';
import { DismissTo } from '@/features/navigation/DismissTo';
import { ToastScrollView } from '@/features/undo/ToastScroll';
import { addonExtra } from '@/format/addons';
import { dayKeyOf, formatMinutes, formatTime } from '@/format/date';
import { formatPrice } from '@/format/money';
import { joinWithDots, lowerFirst, shortNameOf } from '@/format/text';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useSingleFlight } from '@/hooks/useSingleFlight';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { DisabledReason } from '@/ui/DisabledReason';
import { CheckOption } from '@/ui/CheckOption';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';

// The add-ons of a booked visit (the add-ons design, "Changing add-ons on a visit"): any visit not
// cancelled, a past one too. A future visit that no longer fits its time offers a move or saving anyway.
const VisitAddons = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { offerUndo } = useUndo();
  const { startMove } = useMoveDraft();
  const leaveVisit = useLeaveVisit();
  const { space } = useTheme();
  const { appointment, patient, service } = visitRow(data, id);
  const [picks, setPicks] = useState<readonly AddonPick[]>(appointment.addons);
  const [clash, setClash] = useState<AddonsClash | null>(null);
  // One save at a time: a second tap would take the saved visit as the one to undo to.
  const once = useSingleFlight('leave');

  const rows = addonRowsOf(data.serviceAddons, service.id, appointment.addons);
  const total = withAddonPicks(appointment, picks);
  const changed = !sameAddons(picks, appointment.addons);
  const [asking, setAsking] = useState(false);
  const leave = () => {
    if (changed) setAsking(true);
    else router.back();
  };
  useBackPress(leave);
  // Cancelled while open (a sync): no save can be taken any more, and the card says why.
  if (appointment.status !== 'active')
    return (
      <DismissTo
        href={`/visit/${id}`}
        announce={changed ? `${whyClosed(appointment)} Доповнення не збережено.` : whyClosed(appointment)}
      />
    );

  const save = async (anyway: boolean) => {
    const outcome = addonsChangeOutcome(data.clinic, appointment, picks, data.now);
    if (outcome.kind === 'doesNotFit' && !anyway) {
      setClash(outcome.clash);
      return;
    }
    setClash(null);
    await once(async () => {
      const previous = await data.changeAddons(appointment.id, picks);
      // Not saved (the save-failed sheet says so): "Зберегти" can be tapped again.
      if (!previous) return false;
      offerUndo({ text: 'Доповнення змінено', detail: null, undo: () => data.restore(previous) });
      // Back to the visit's day, as a cancel or a move, or to the booking the card was opened from.
      leaveVisit({ pathname: '/', params: { date: dayKeyOf(appointment.startsAt) } });
      return true;
    });
  };
  // The longer visit goes to a new time: step 2 of a move of its own procedure, with these add-ons.
  const moveInstead = () => {
    setClash(null);
    startMove(picks);
    router.replace({ pathname: '/visit/[id]/time', params: { id } });
  };
  const clashText = (): string => {
    if (clash?.kind === 'visit') return ` і накладеться на запис о ${formatTime(clash.visit.startsAt)}.`;
    if (clash?.kind === 'patient') {
      const other = data.services.find(({ id: serviceId }) => serviceId === clash.visit.serviceId);
      const what = other ? ` (${other.name})` : '';
      return ` і накладеться на запис цього пацієнта о ${formatTime(clash.visit.startsAt)}${what}.`;
    }
    if (clash?.kind === 'break' || clash?.kind === 'closed') {
      const what = clash.kind === 'break' ? 'перерву' : 'закритий час';
      return ` і накладеться на ${what} (${clash.span.start}–${clash.span.end}).`;
    }
    return ' і вийде за робочий час кабінету.';
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Доповнення"
        subtitle={joinWithDots(shortNameOf(patient.name), service.name)}
        onBack={leave}
      />
      <ToastScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: space.lg,
          gap: space.sm,
        }}
      >
        {rows.map((row) => (
          <CheckOption
            key={row.id}
            label={row.name}
            hint={addonExtra(row.minutes, row.priceKop)}
            checked={picks.some((pick) => pick.id === row.id)}
            onPress={() => setPicks((current) => toggleRow(rows, current, row.id))}
          />
        ))}
      </ToastScrollView>
      <BottomBar>
        <Text accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
          Стане:{' '}
          <Text weight="bold">{joinWithDots(formatMinutes(total.durationMin), formatPrice(total.priceKop))}</Text>
        </Text>
        {!changed && <DisabledReason reason="Змін немає" />}
        <Button label="Зберегти" icon={Check} size="large" disabled={!changed} onPress={() => save(false)} />
      </BottomBar>

      <LeaveSheet
        visible={asking}
        subtitle="Вибрані доповнення не збережуться."
        onLeave={() => {
          setAsking(false);
          router.back();
        }}
        onStay={() => setAsking(false)}
      />
      <BottomSheet visible={clash !== null} onClose={() => setClash(null)} title="Не вміщається в час">
        <SheetBox>
          <Text>
            З доповненнями {lowerFirst(service.name)} триватиме{' '}
            <Text weight="bold">{formatMinutes(total.durationMin)}</Text>
            {clashText()}
          </Text>
        </SheetBox>
        <Button label="Перенести на інший час" size="large" onPress={moveInstead} />
        <Button label="Зберегти все одно" variant="primaryOutline" size="large" onPress={() => save(true)} />
        <Button label="Повернутись" variant="muted" onPress={() => setClash(null)} />
      </BottomSheet>
    </View>
  );
};

export default VisitAddons;
