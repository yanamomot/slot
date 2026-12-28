import { useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView } from 'react-native';

import { useData } from '@/data/store';
import { visitRow } from '@/features/day/dayView';
import { checkPhone, formatPhone, phoneProblemText, typePhone } from '@/format/phone';
import { useBackPress } from '@/hooks/useBackPress';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useToastSpace } from '@/hooks/useToastSpace';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { Button } from '@/ui/Button';
import { DisabledReason } from '@/ui/DisabledReason';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';

// "Дані пацієнта" (6.3), opened by «Змінити ім’я чи номер»: the name and number of the person, for every visit of theirs.
const PatientEdit = () => {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { space } = useTheme();
  const toastSpace = useToastSpace();
  const { patient } = visitRow(data, id);
  const [name, setName] = useState(patient.name);
  const [phoneText, setPhoneText] = useState(formatPhone(patient.phoneE164));
  const [phoneTouched, setPhoneTouched] = useState(false);

  const phone = checkPhone(phoneText);
  const trimmed = name.trim();
  const changed = trimmed !== patient.name || !phone.ok || phone.e164 !== patient.phoneE164;
  const ready = trimmed !== '' && phone.ok && changed;
  // Why «Зберегти» is grey, unless the number field already says it.
  const reason = !changed
    ? 'Змін немає'
    : trimmed === ''
      ? 'Введіть ім’я пацієнта'
      : !phone.ok && !phoneTouched
        ? phoneProblemText(phone)
        : null;
  const [asking, setAsking] = useState(false);
  const leave = () => {
    if (changed) setAsking(true);
    else router.back();
  };
  useBackPress(leave);

  const save = async () => {
    if (!phone.ok) {
      throw new Error('Save is enabled only with a checked number');
    }
    if (await data.updatePatient({ ...patient, name: trimmed, phoneE164: phone.e164 })) router.back();
  };

  return (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
      <ScreenHeader title="Дані пацієнта" onBack={leave} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.lg + toastSpace, gap: space.lg }}
      >
        <TextField
          label="Пацієнт"
          value={name}
          onChangeText={setName}
          placeholder="Прізвище та ім’я, наприклад Коваль Ірина"
        />
        <TextField
          label="Номер телефону"
          value={phoneText}
          onChangeText={(text) => setPhoneText(typePhone(text))}
          placeholder="0__ ___ __ __"
          phone
          error={!phone.ok && phoneTouched ? phoneProblemText(phone) : undefined}
          onBlur={() => setPhoneTouched(true)}
        />
        <Banner tone="info">
          <Text variant="caption" color="primaryText">
            Зміни з’являться в усіх записах цієї людини.
          </Text>
        </Banner>
      </ScrollView>
      <BottomBar>
        {reason !== null && <DisabledReason reason={reason} />}
        <Button label="Зберегти" icon={Check} size="large" disabled={!ready} onPress={save} />
      </BottomBar>
      <LeaveSheet
        visible={asking}
        subtitle="Зміни пацієнта не збережені."
        onLeave={() => {
          setAsking(false);
          router.back();
        }}
        onStay={() => setAsking(false)}
      />
    </KeyboardAvoidingView>
  );
};

export default PatientEdit;
