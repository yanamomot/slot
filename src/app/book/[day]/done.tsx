import { router } from 'expo-router';
import { Check, Plus } from 'lucide-react-native';
import { useEffect } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/store';
import { sayOnPhone } from '@/features/booking/done';
import { useBookingDraft } from '@/features/booking/draft';
import { dayKeyOf, formatMinutes, formatShortDate, formatTime, type DayKey } from '@/format/date';
import { formatPrice } from '@/format/money';
import { formatPhone } from '@/format/phone';
import { joinWithDots } from '@/format/text';
import { useTheme } from '@/theme/theme';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { RoomChip } from '@/ui/RoomChip';
import { Text } from '@/ui/Text';

// "Записано!" (2.6): what was saved, the sum and a phrase to say on the phone.
const Done = () => {
  const data = useData();
  const { draft, saved, bookAnother } = useBookingDraft();
  const { colors, size, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const booking = draft.booking;
  const visits = data.appointments
    .filter(({ id }) => booking?.appointmentIds.includes(id))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const firstDay: DayKey = visits[0] ? dayKeyOf(visits[0].startsAt) : draft.day;

  // The way back from here is the calendar, not the steps of the booking (specification, 50+).
  const toCalendar = () => router.dismissTo({ pathname: '/', params: { date: firstDay } });
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      router.dismissTo({ pathname: '/', params: { date: firstDay } });
      return true;
    });
    return () => subscription.remove();
  }, [firstDay]);

  // "Записати ще когось" and "Виправити" clear the booking while this screen is leaving.
  if (!booking) return null;
  const patient = data.patients.find(({ id }) => id === booking.patientId);
  if (!patient) {
    throw new Error(`No patient ${booking.patientId} for the booking`);
  }
  const days = [...new Set(visits.map(({ startsAt }) => dayKeyOf(startsAt)))];
  const total = visits.reduce((sum, { priceKop }) => sum + priceKop, 0);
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
          {days.map((day, index) => (
            <View key={day} style={{ gap: space.md }}>
              <Text variant="title">{formatShortDate(day)}</Text>
              {index === 0 && (
                <Text variant="emphasis">{joinWithDots(patient.name, formatPhone(patient.phoneE164))}</Text>
              )}
              {divider}
              {visits
                .filter(({ startsAt }) => dayKeyOf(startsAt) === day)
                .map((visit) => {
                  const service = data.services.find(({ id }) => id === visit.serviceId);
                  const room = data.rooms.find(({ id }) => id === visit.roomId);
                  if (!service || !room) {
                    throw new Error(`Visit ${visit.id} has no service or room`);
                  }
                  return (
                    // The chip follows the time and moves under it when the line is too short.
                    <View key={visit.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
                      <View
                        style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}
                      >
                        <Text variant="title" style={{ fontVariant: ['tabular-nums'] }}>
                          {formatTime(visit.startsAt)}
                        </Text>
                        <RoomChip
                          label={joinWithDots(service.name, formatMinutes(visit.durationMin))}
                          color={room.color}
                        />
                      </View>
                      <Text weight="bold">{formatPrice(visit.priceKop)}</Text>
                    </View>
                  );
                })}
            </View>
          ))}
          {divider}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
            <Text variant="emphasis" weight="bold">
              Разом
            </Text>
            <Text variant="emphasis" weight="bold">
              {formatPrice(total)}
            </Text>
          </View>
        </Card>
      </ScrollView>
      <View
        style={{
          gap: space.md,
          paddingHorizontal: space.lg,
          paddingTop: space.md,
          paddingBottom: insets.bottom + space.xl,
        }}
      >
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
          onPress={() => {
            data.unbook(booking);
            router.dismissTo({ pathname: '/book/[day]/services', params: { day: draft.day } });
            saved(null);
          }}
        />
      </View>
    </View>
  );
};

export default Done;
