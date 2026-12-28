import { useRef, useState } from 'react';
import { KeyboardAvoidingView, View, type TextInputInstance } from 'react-native';

import { BOOKING_STEPS, NO_SHOW_WARNING_FROM } from '@/config';
import { useData } from '@/data/store';
import { useCalls } from '@/features/calls/CallsProvider';
import { cancelledBanner, lineBanner, logBanner, noShowBanner, type NumberBanner } from '@/features/booking/calls';
import { useBookingDraft, type NumberSource } from '@/features/booking/draft';
import {
  asksBeforeLeaving,
  knownPatient,
  noShowCount,
  otherPersonChosen,
  patientsOnPhone,
  personRecords,
  type PersonRecord,
} from '@/features/booking/person';
import { PersonRecordRow } from '@/features/booking/PersonRecordRow';
import { reportError } from '@/features/crashes/reportProblem';
import { ToastScrollView } from '@/features/undo/ToastScroll';
import { checkPhone, phoneProblemText, typePhone } from '@/format/phone';
import { pluralUk } from '@/format/plural';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
import { DisabledReason } from '@/ui/DisabledReason';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { RadioOption } from '@/ui/RadioOption';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';

const OTHER_PERSON = 'other';

// Step 1 of a new booking, "Хто записується" (2.2, 3.2–3.5).
const PatientStep = () => {
  const router = useGuardedRouter();
  const data = useData();
  const calls = useCalls();
  const { draft, setName, typePhone: setPhoneText, takeNumber, otherPerson } = useBookingDraft();
  // "Інша людина" takes her straight to the name, which sits above the choice (TalkBack focus included).
  const nameField = useRef<TextInputInstance>(null);
  const chooseOtherPerson = () => {
    otherPerson();
    nameField.current?.focus();
  };
  const { space } = useTheme();
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [contactsFailed, setContactsFailed] = useState(false);
  // Back on step 1 leaves the booking, so what she typed would be gone: it asks first.
  const [asking, setAsking] = useState(false);
  const leave = () => {
    if (asksBeforeLeaving(draft)) setAsking(true);
    else router.back();
  };
  useBackPress(leave);

  const phone = checkPhone(draft.phoneText);
  const onPhone = phone.ok ? patientsOnPhone(data.patients, phone.e164) : [];
  const known = knownPatient(draft, data.patients);
  const several = onPhone.length > 1;
  // Several people on the number, or another person on it after "Записати ще когось" (3.3).
  const askWho = several || (draft.anotherPerson && onPhone.length > 0);
  const records = known ? personRecords(data, known.id, data.now) : [];
  const noShows = known ? noShowCount(data.appointments, known.id) : 0;
  const banner = bannerOf(draft.source, data, calls);

  const nameMissing = draft.name.trim() === '';
  const phoneError = !phone.ok && phoneTouched && draft.phoneText.trim() !== '' ? phoneProblemText(phone) : undefined;
  // Why "Далі" is grey, unless the field already says it.
  const hint = nameMissing
    ? askWho && !draft.otherChosen
      ? 'Виберіть, кого записуєте'
      : phone.ok
        ? 'Введіть ім’я пацієнта, щоб продовжити'
        : 'Введіть номер та ім’я, щоб продовжити'
    : phone.ok || phoneError !== undefined
      ? null
      : phoneProblemText(phone);
  const ready = phone.ok && !nameMissing;

  const noShowWarning = noShows >= NO_SHOW_WARNING_FROM && (
    <Banner tone="warning">
      <Text variant="caption" weight="semibold" color="warningText">
        {`Уже ${noShows} ${pluralUk(noShows, ['раз', 'рази', 'разів'])} не прийшов. Попросіть підтвердити запис напередодні.`}
      </Text>
    </Banner>
  );

  // Over the flow, past visits too: "Назад" returns to this step with what was entered.
  const openRecord = (record: PersonRecord) => {
    router.push({ pathname: '/visit/[id]', params: { id: record.appointment.id, from: 'booking' } });
  };

  return (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
      <ScreenHeader title="Записати" subtitle={`Крок 1 з ${BOOKING_STEPS} · Хто записується`} onBack={leave} />
      <ToastScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: space.md,
          paddingBottom: space.lg,
          gap: space.md,
        }}
      >
        <StepProgress step={1} total={BOOKING_STEPS} />
        {banner && (
          <Banner tone={draft.source.kind === 'search' || draft.source.kind === 'again' ? 'repeat' : 'call'}>
            <Text weight="bold" color="primaryText">
              {banner.title}
            </Text>
            <Text variant="caption" color="primaryText">
              {banner.subtitle}
            </Text>
          </Banner>
        )}
        <Card style={{ padding: space.lg, gap: space.lg }}>
          <View style={{ gap: space.sm }}>
            <TextField
              ref={nameField}
              label="Пацієнт"
              value={draft.name}
              onChangeText={setName}
              placeholder="Прізвище та ім’я, наприклад Коваль Ірина"
              note={known && !askWho ? '✓ Уже є в записах' : undefined}
              autoFocus={draft.phoneText !== '' && nameMissing && !askWho}
            />
            {!askWho && known && (
              <Button
                label="Записати іншу людину на цей номер"
                variant="soft"
                style={{ alignSelf: 'flex-start' }}
                onPress={chooseOtherPerson}
              />
            )}
            {!askWho && noShowWarning}
          </View>
          <TextField
            label="Номер телефону"
            value={draft.phoneText}
            onChangeText={(text) => setPhoneText(typePhone(text))}
            placeholder="0__ ___ __ __"
            phone
            prefilled={draft.source.kind !== 'typed'}
            error={phoneError}
            autoFocus={draft.phoneText === ''}
            onBlur={() => setPhoneTouched(true)}
          />
        </Card>

        {askWho && (
          <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
            <Text variant="caption" weight="semibold" color="textMuted">
              {whoQuestion(onPhone.length)}
            </Text>
            {onPhone.map((patient) => (
              <RadioOption
                key={patient.id}
                label={patient.name}
                selected={known?.id === patient.id}
                onPress={() => setName(patient.name)}
              />
            ))}
            <RadioOption
              key={OTHER_PERSON}
              label="Інша людина"
              hint="Ввести нове ім’я"
              selected={otherPersonChosen(known !== undefined, draft)}
              onPress={chooseOtherPerson}
            />
            {noShowWarning}
          </View>
        )}

        {records.length > 0 && (
          <Card style={{ paddingTop: space.md, paddingHorizontal: space.lg, paddingBottom: space.xs }}>
            <Text weight="bold" accessibilityRole="header" style={{ paddingBottom: space.sm }}>
              Записи цієї людини
            </Text>
            {records.map((record) => (
              <PersonRecordRow key={record.appointment.id} record={record} onOpen={openRecord} />
            ))}
          </Card>
        )}

        <ButtonRow>
          <Button
            label="Останні дзвінки"
            variant="outline"
            onPress={() => router.push({ pathname: '/book/[day]/calls', params: { day: draft.day } })}
          />
          {/* Android's own contact picker: it lends the app the one number picked, no permission asked. */}
          <Button
            label="Контакти"
            variant="outline"
            onPress={() => {
              setContactsFailed(false);
              calls.pickContact().then(
                (picked) => {
                  if (!picked) return;
                  const checked = checkPhone(picked.phone);
                  // A number the app cannot read goes into the field as it is, under its usual error.
                  if (checked.ok) takeNumber(checked.e164, { kind: 'contact' }, picked.name);
                  else {
                    setPhoneText(typePhone(picked.phone));
                    setPhoneTouched(true);
                  }
                },
                (error: unknown) => {
                  reportError('Could not take the number from the contacts', error);
                  setContactsFailed(true);
                },
              );
            }}
          />
        </ButtonRow>
        {contactsFailed && (
          <Text variant="caption" weight="semibold" color="dangerText">
            Не вдалося відкрити контакти. Введіть номер вручну.
          </Text>
        )}
      </ToastScrollView>

      <BottomBar>
        {hint !== null && <DisabledReason reason={hint} />}
        <Button
          label="Далі — вибрати послугу"
          size="large"
          disabled={!ready}
          onPress={() => router.push({ pathname: '/book/[day]/services', params: { day: draft.day } })}
        />
      </BottomBar>
      <LeaveSheet
        visible={asking}
        subtitle="Введені ім’я та номер не збережуться."
        onLeave={() => {
          setAsking(false);
          router.back();
        }}
        onStay={() => setAsking(false)}
      />
    </KeyboardAvoidingView>
  );
};

// 3.3 says "двоє"; one person is the case of "Записати ще когось".
const whoQuestion = (people: number): string => {
  if (people === 1) return 'Кого записуємо?';
  if (people === 2) return 'За цим номером у базі двоє. Кого записуємо?';
  return 'За цим номером у базі кілька людей. Кого записуємо?';
};

const bannerOf = (
  source: NumberSource,
  { appointments, now }: ReturnType<typeof useData>,
  { activeCall, recentCalls }: ReturnType<typeof useCalls>,
): NumberBanner | null => {
  if (source.kind === 'line') return activeCall ? lineBanner(activeCall, now) : null;
  if (source.kind === 'log') {
    // The log is read again on every return to the app, and a call older than its days drops out of it;
    // the number stays in the field, only the banner about the call goes.
    const entry = recentCalls.find(({ id }) => id === source.callId);
    return entry ? logBanner(entry, now) : null;
  }
  if (source.kind === 'search') return { title: 'Пацієнт із пошуку', subtitle: 'Ім’я й номер уже вписані' };
  if (source.kind === 'again') {
    const missed = appointments.find(({ id }) => id === source.appointmentId);
    if (!missed) {
      throw new Error(`No visit ${source.appointmentId} to book again`);
    }
    return (missed.status === 'cancelled' ? cancelledBanner : noShowBanner)(missed.startsAt, now);
  }
  return null;
};

export default PatientStep;
