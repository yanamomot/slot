import { useFocusEffect } from 'expo-router';
import { Check, Plus } from 'lucide-react-native';
import { useCallback } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/store';
import { doneView, sayOnPhone } from '@/features/booking/done';
import { useBookingDraft } from '@/features/booking/draft';
import { serviceLabel } from '@/format/addons';
import { formatMinutes, formatShortDate, formatTime, type DayKey } from '@/format/date';
import { formatPrice } from '@/format/money';
import { formatPhone } from '@/format/phone';
import { joinWithDots } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { RoomChip } from '@/ui/RoomChip';
import { Text } from '@/ui/Text';

// "Записано!" (2.6): what was saved, the sum and a phrase to say on the phone.
const Done = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { draft, saved, bookAnother } = useBookingDraft();
  const { colors, size, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const booking = draft.booking;
  const view = booking && doneView(data, booking);
  const firstDay: DayKey = view?.days[0]?.day ?? draft.day;

  // The way back from here is the calendar, not the steps of the booking (specification, 50+).
  const toCalendar = useCallback(
    () => router.dismissTo({ pathname: '/', params: { date: firstDay } }),
    [router, firstDay],
  );
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        toCalendar();
        return true;
      });
      return () => subscription.remove();
    }, [toCalendar]),
  );

  // "Записати ще когось" and "Виправити" clear the booking while this screen is leaving.
  if (!booking || !view) return null;
  const { patient, visits, days, totalKop } = view;
  const divider = <View style={{ height: space.hairline, backgroundColor: colors.border }} />;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.xl,
          padding: space.xl,
          paddingTop: insets.top + space.xl,
        }}
      >
        <View
          style={{
            width: size.doneMark,
            height: size.doneMark,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.primary,
          }}
        >
          <Check size={size.control} color={colors.onPrimary} />
        </View>
        <Text variant="time" accessibilityRole="header" style={{ textAlign: 'center' }}>
          Записано!
        </Text>
        {/* Right under the title: the words she reads out must be seen without scrolling, at any font. */}
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
          Пацієнт з’явився в календарі. Можна сказати по телефону: «{sayOnPhone(visits)}».
        </Text>
        <Card style={{ alignSelf: 'stretch', padding: space.lg, gap: space.md }}>
          {days.map(({ day, visits: ofDay }, index) => (
            <View key={day} style={{ gap: space.md }}>
              <Text variant="title">{formatShortDate(day)}</Text>
              {index === 0 && (
                <Text variant="emphasis">{joinWithDots(patient.name, formatPhone(patient.phoneE164))}</Text>
              )}
              {divider}
              {ofDay.map(({ appointment, service, room }) => (
                // The chip follows the time and moves under it when the line is too short.
                <View key={appointment.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
                  <View
                    style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}
                  >
                    <Text variant="title" style={{ fontVariant: ['tabular-nums'] }}>
                      {formatTime(appointment.startsAt)}
                    </Text>
                    <RoomChip
                      label={joinWithDots(
                        serviceLabel(service.name, appointment.addons),
                        formatMinutes(appointment.durationMin),
                      )}
                      color={room.color}
                    />
                  </View>
                  <Text weight="bold">{formatPrice(appointment.priceKop)}</Text>
                </View>
              ))}
            </View>
          ))}
          {divider}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
            <Text variant="emphasis" weight="bold">
              Разом
            </Text>
            <Text variant="emphasis" weight="bold">
              {formatPrice(totalKop)}
            </Text>
          </View>
        </Card>
      </ScrollView>
      <BottomBar gap="md">
        <Button label="Готово" size="large" onPress={toCalendar} />
        <Button
          label="Записати ще когось"
          icon={Plus}
          variant="secondary"
          size="large"
          onPress={() => {
            router.dismissTo({ pathname: '/book/[day]/patient', params: { day: draft.day } });
            bookAnother();
          }}
        />
        <Button
          label="Щось не так? Виправити"
          variant="muted"
          onPress={async () => {
            if (!(await data.unbook(booking))) return;
            router.dismissTo({ pathname: '/book/[day]/services', params: { day: draft.day } });
            saved(null);
          }}
        />
      </BottomBar>
    </View>
  );
};

export default Done;
