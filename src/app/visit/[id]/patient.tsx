import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/data/store';
import { visitRow } from '@/features/day/dayView';
import { checkPhone, formatPhone, phoneProblemText, typePhone } from '@/format/phone';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { Button } from '@/ui/Button';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';

// "Змінити пацієнта" (6.3): the name and number of the person, for every visit of theirs.
const PatientEdit = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  const { patient } = visitRow(data, id);
  const [name, setName] = useState(patient.name);
  const [phoneText, setPhoneText] = useState(formatPhone(patient.phoneE164));
  const [phoneTouched, setPhoneTouched] = useState(false);

  const phone = checkPhone(phoneText);
  const trimmed = name.trim();
  const changed = trimmed !== patient.name || !phone.ok || phone.e164 !== patient.phoneE164;
  const ready = trimmed !== '' && phone.ok && changed;

  const save = () => {
    if (!phone.ok) {
      throw new Error('Save is enabled only with a checked number');
    }
    data.updatePatient({ ...patient, name: trimmed, phoneE164: phone.e164 });
    router.back();
  };

  return (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
      <ScreenHeader title="Змінити пацієнта" onBack={() => router.back()} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <TextField label="Пацієнт" value={name} onChangeText={setName} placeholder="Введіть, як звати пацієнта" />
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
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: insets.bottom + space.xl }}>
        <Button label="Зберегти" icon={Check} size="large" disabled={!ready} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
};

export default PatientEdit;
