import { isWeekend } from 'date-fns';
import { Redirect, useRouter } from 'expo-router';
import { Calendar, Clock, Cloud, Lock, Phone, Search, Settings, User } from '@/ui/icons';
import { useRef, useState, type ReactNode } from 'react';
import { View, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UNDO_TOAST_SEC } from '@/config';
import { useData } from '@/data/store';
import { FreeTimes } from '@/features/booking/FreeTimes';
import { NoFreeTimeCard } from '@/features/booking/NoFreeTimeCard';
import { ServicePicker } from '@/features/booking/ServicePicker';
import { MonthCalendar } from '@/features/day/MonthCalendar';
import { WeekStrip } from '@/features/day/WeekStrip';
import { dayKeyOf, type DayKey } from '@/format/date';
import { phoneProblemText } from '@/format/phone';
import { useTheme, useThemePreference, type ThemePreference } from '@/theme/theme';
import type { ColorToken, RoomColorKey } from '@/theme/tokens';
import { SyncLine, SyncNotice } from '@/features/sync/SyncNotice';
import { useCalls } from '@/features/calls/CallsProvider';
import type { SyncState } from '@/features/sync/syncView';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button, type ButtonVariant } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { Card } from '@/ui/Card';
import { FilterChip } from '@/ui/FilterChip';
import { Hint } from '@/ui/Hint';
import { IconButton } from '@/ui/IconButton';
import { IconCircle } from '@/ui/IconCircle';
import { NameRow } from '@/ui/NameRow';
import { NavRow } from '@/ui/NavRow';
import { ProgressBar } from '@/ui/ProgressBar';
import { RadioOption } from '@/ui/RadioOption';
import { CheckOption } from '@/ui/CheckOption';
import { DisabledReason } from '@/ui/DisabledReason';
import { LeaveSheet } from '@/ui/LeaveSheet';
import { RoomChip } from '@/ui/RoomChip';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SheetBox } from '@/ui/SheetBox';
import { StepProgress } from '@/ui/StepProgress';
import { Text } from '@/ui/Text';
import { SearchField } from '@/ui/SearchField';
import { TextField } from '@/ui/TextField';
import { UndoToast } from '@/ui/UndoToast';
import { TimeInput } from '@/ui/TimeInput';
import { demoId } from '@/data/demoIds';
import { CopyDaySheet } from '@/features/settings/CopyDaySheet';
import { DayBreaks } from '@/features/settings/DayBreaks';
import type { AddonDraft } from '@/features/settings/addonDraft';
import type { RoomDraft } from '@/features/settings/room';
import { ServiceAddons } from '@/features/settings/ServiceAddons';
import { ServiceRow } from '@/features/settings/ServiceRow';
import { AffectedVisits } from '@/features/settings/AffectedVisits';
import { ToastScrollView } from '@/features/undo/ToastScroll';
import { Tappable } from '@/ui/Tappable';

// Development-only UI kit: tokens and every shared block in all its variants, in both themes.
// Opened from Settings in a dev build; a release build redirects to the day screen.

/** Every state the cloud can be in, as the day shows it (13.5–13.8). */
const SYNC_STATES: readonly SyncState[] = [
  { kind: 'saved' },
  { kind: 'offline', pending: 3, stuck: false },
  { kind: 'offline', pending: 3, stuck: true },
  { kind: 'cloudDown', stuck: false },
  { kind: 'relogin', stuck: false },
  { kind: 'failed' },
];

const THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Світла' },
  { value: 'dark', label: 'Темна' },
  { value: 'system', label: 'Як у телефоні' },
];

const TEXT_ON_BACKGROUND: readonly { text: ColorToken; background: ColorToken }[] = [
  { text: 'text', background: 'bg' },
  { text: 'textMuted', background: 'surface' },
  { text: 'primaryText', background: 'surface' },
  { text: 'onPrimary', background: 'primary' },
  { text: 'primaryText', background: 'primarySoft' },
  { text: 'onInverse', background: 'inverseSurface' },
  { text: 'inverseAccent', background: 'inverseSurface' },
  { text: 'dangerText', background: 'dangerSoft' },
  { text: 'warningText', background: 'warningSoft' },
  { text: 'success', background: 'successSoft' },
];

const ROOM_SAMPLES: readonly { key: RoomColorKey; label: string }[] = [
  { key: 'blue', label: 'Ендоскопія' },
  { key: 'purple', label: 'УЗІ' },
  { key: 'teal', label: 'Бірюзовий' },
  { key: 'orange', label: 'Помаранчевий' },
  { key: 'pink', label: 'Рожевий' },
  { key: 'green', label: 'Зелений' },
];

const SAMPLE = 'Вівторок, 15 грудня · Їжак ґудзик є «так» – 09:45';

// "inverse" lives on the dark toast only: see the UndoToast section.
const BUTTON_VARIANTS: readonly ButtonVariant[] = [
  'primary',
  'picked',
  'soft',
  'secondary',
  'outline',
  'primaryOutline',
  'muted',
  'danger',
  'dangerOutline',
  'dangerSoft',
  'dashed',
];

// The longest texts a screen may get: check them at the phone's largest font. Nothing may be cut
// off or break inside a word (design/layout.md, "Long text").
const LONG_NAME = 'Костянтинопольська-Білоцерківська Олександра-Вікторія';
const LONG_SERVICE = 'УЗІ черевної порожнини та заочеревинного простору · 45\u00A0хв';

const KIT_TIMES = ['08:30', '09:15', '10:00', '12:45'] as const;

const KIT_BREAKS = [
  { start: '10:00', end: '10:15' },
  { start: '12:30', end: '13:30' },
];
const KIT_ROOM: RoomDraft = {
  name: 'УЗІ',
  color: 'purple',
  hours: { 1: { start: '09:00', end: '16:00' }, 2: { start: '09:00', end: '16:00' } },
  breaks: { 1: KIT_BREAKS },
};

// The second one has a price but no name: it shows the error.
const KIT_ADDONS: readonly AddonDraft[] = [
  { id: 'kit-biopsy', name: 'Біопсія', minutes: '10', price: '400' },
  { id: 'kit-noname', name: '', minutes: '', price: '900' },
];
const KIT_SERVICE = {
  id: 'kit-service',
  roomId: 'kit-room',
  name: LONG_SERVICE,
  durationMin: 30,
  priceKop: 180_000,
  hidden: false,
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="title">{title}</Text>
      {children}
    </View>
  );
};

const UiKitScreen = () => {
  const { colors, roomColors, font, space, radius, size } = useTheme();
  const { preference, setPreference } = useThemePreference();
  const insets = useSafeAreaInsets();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [kitAddons, setKitAddons] = useState<readonly AddonDraft[]>(KIT_ADDONS);
  const [kitChecks, setKitChecks] = useState({ hours: true, breaks: false });
  const [filter, setFilter] = useState('Усі');
  const [name, setName] = useState('');
  const [searchText, setSearchText] = useState('Бонд');
  const [radio, setRadio] = useState('Коваль Ірина');
  const [clock, setClock] = useState('12:30');
  const [kitServiceId, setKitServiceId] = useState(demoId('svc-colono'));
  const [kitTime, setKitTime] = useState<string | null>('10:00');
  const [toastKey, setToastKey] = useState(0);
  const { now, appointments } = useData();
  const router = useRouter();
  const { activeCall, setDemoCallOn } = useCalls();
  const today = dayKeyOf(now);
  const [kitDay, setKitDay] = useState<DayKey>(today);
  const closedOnWeekend = (day: DayKey) => isWeekend(new Date(`${day}T12:00:00`));
  const noop = () => undefined;
  const hintTarget = useRef<ViewInstance>(null);
  const [hintOpen, setHintOpen] = useState(false);

  return (
    <ToastScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{
        padding: space.lg,
        paddingTop: insets.top + space.lg,
        paddingBottom: insets.bottom + space.xxl,
        gap: space.xl,
      }}
    >
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: space.sm }}>
        {THEME_OPTIONS.map((option) => {
          const selected = option.value === preference;
          return (
            <Tappable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setPreference(option.value)}
              style={{
                flex: 1,
                minHeight: size.control,
                borderRadius: radius.md,
                borderWidth: space.hairline,
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected ? colors.primary : colors.surface,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: space.sm,
              }}
            >
              <Text
                variant="caption"
                weight="semibold"
                color={selected ? 'onPrimary' : 'text'}
                style={{ textAlign: 'center' }}
              >
                {option.label}
              </Text>
            </Tappable>
          );
        })}
      </View>

      <Button
        label={`Демо: дзвінок на лінії · ${activeCall ? 'так' : 'ні'}`}
        variant={activeCall ? 'primary' : 'outline'}
        onPress={() => setDemoCallOn(activeCall === null)}
      />

      <Section title="Text">
        {(Object.keys(font.size) as (keyof typeof font.size)[]).map((variant) => (
          <Text key={variant} variant={variant}>
            {variant} · {SAMPLE}
          </Text>
        ))}
        {(Object.keys(font.weight) as (keyof typeof font.weight)[]).map((weight) => (
          <Text key={weight} weight={weight}>
            body {weight} · {SAMPLE}
          </Text>
        ))}
      </Section>

      <Section title="Icons (Lucide)">
        <View style={{ flexDirection: 'row', gap: space.lg }}>
          <Calendar size={size.icon} color={colors.text} />
          <Search size={size.icon} color={colors.text} />
          <Settings size={size.icon} color={colors.text} />
          <Phone size={size.icon} color={colors.text} />
          <Calendar size={size.icon} color={colors.primaryText} />
          <Calendar size={size.icon} color={colors.textMuted} />
        </View>
      </Section>

      <Section title="Text on background">
        {TEXT_ON_BACKGROUND.map(({ text, background }) => (
          <View
            key={`${text}-${background}`}
            style={{
              backgroundColor: colors[background],
              borderRadius: radius.md,
              borderWidth: space.hairline,
              borderColor: colors.border,
              paddingHorizontal: space.lg,
              paddingVertical: space.md,
            }}
          >
            <Text color={text}>
              {text} on {background}
            </Text>
          </View>
        ))}
      </Section>

      <Section title="Room colours">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {ROOM_SAMPLES.map(({ key, label }) => (
            <View
              key={key}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: roomColors[key].chipBg,
                borderRadius: radius.full,
                paddingHorizontal: space.md,
                paddingVertical: space.xs,
                gap: space.sm,
              }}
            >
              <View
                style={{
                  width: space.md,
                  height: space.md,
                  borderRadius: radius.full,
                  backgroundColor: roomColors[key].dot,
                }}
              />
              <Text variant="caption" weight="semibold" style={{ color: roomColors[key].chipText }}>
                {label}
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Radii and heights">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {(Object.keys(radius) as (keyof typeof radius)[]).map((name) => (
            <View
              key={name}
              style={{
                width: size.controlLarge,
                height: size.controlLarge,
                borderRadius: radius[name],
                backgroundColor: colors.surfaceMuted,
                borderWidth: space.hairline,
                borderColor: colors.borderInput,
              }}
            />
          ))}
        </View>
        {(Object.keys(size) as (keyof typeof size)[]).map((name) => (
          <View
            key={name}
            style={{
              height: size[name],
              borderRadius: radius.md,
              backgroundColor: colors.surface,
              borderWidth: space.hairline,
              borderColor: colors.border,
              justifyContent: 'center',
              paddingHorizontal: space.lg,
            }}
          >
            <Text color="textMuted">
              {name} · {size[name]}
            </Text>
          </View>
        ))}
      </Section>

      <Section title="Button">
        {BUTTON_VARIANTS.map((variant) => (
          <Button key={variant} label={variant} variant={variant} onPress={noop} />
        ))}
        <Button label="large · Повернутись до сьогодні" size="large" onPress={noop} />
        <Button label="icon · Подзвонити" icon={Phone} onPress={noop} />
        <Button label="disabled · Далі — вибрати послугу" size="large" disabled onPress={noop} />
      </Section>

      <Section title="ButtonRow">
        <ButtonRow>
          <Button label="Прийшов" onPress={noop} />
          <Button label="Не прийшов" variant="outline" onPress={noop} />
        </ButtonRow>
      </Section>

      <Section title="BottomBar, DisabledReason">
        <View style={{ backgroundColor: colors.bg }}>
          <BottomBar gap="md">
            <Button label="Готово" size="large" onPress={noop} />
            <Button label="Записати ще когось" variant="secondary" size="large" onPress={noop} />
          </BottomBar>
          <BottomBar>
            <DisabledReason reason="Допишіть час" live={false} />
            <Button label="Готово" size="large" disabled onPress={noop} />
          </BottomBar>
        </View>
      </Section>

      <Section title="IconButton">
        <View style={{ flexDirection: 'row', gap: space.lg }}>
          <IconButton icon={Phone} accessibilityLabel="soft" onPress={noop} />
          <IconButton icon={Calendar} accessibilityLabel="plain" variant="plain" onPress={noop} />
          <IconButton icon={Calendar} accessibilityLabel="muted" variant="muted" onPress={noop} />
        </View>
      </Section>

      <Section title="Card, RoomChip">
        <Card style={{ padding: space.lg, gap: space.sm }}>
          <Text weight="semibold">Card</Text>
          <RoomChip label="Гастроскопія" color="blue" />
        </Card>
        <Card highlighted style={{ padding: space.lg, gap: space.sm }}>
          <Text weight="semibold">Card highlighted</Text>
          <RoomChip label="УЗІ нирок" color="purple" />
        </Card>
      </Section>

      <Section title="FilterChip">
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {['Усі', 'Ендоскопія', 'УЗІ'].map((label) => (
            <FilterChip key={label} label={label} selected={label === filter} onPress={() => setFilter(label)} />
          ))}
        </View>
      </Section>

      <Section title="ProgressBar, StepProgress">
        <ProgressBar done={2} total={7} accessibilityLabel="Підтвердили" />
        <StepProgress step={2} total={3} />
      </Section>

      <Section title="Banner">
        <Banner tone="call">
          <Text weight="bold" color="primaryText">
            Зараз на лінії · 01:24
          </Text>
          <Text variant="caption" color="primaryText">
            Номер узято з поточного дзвінка
          </Text>
        </Banner>
        <Banner tone="warning">
          <Text variant="caption" color="warningText">
            <Text variant="caption" weight="bold" color="warningText">
              Уже є запис на сьогодні
            </Text>
            : Гастроскопія о 08:00. Перевірте, чи це не повтор.
          </Text>
        </Banner>
        <Banner tone="repeat">
          <Text weight="bold" color="primaryText">
            Повторний запис
          </Text>
          <Text variant="caption" color="primaryText">
            Дані взято з пошуку
          </Text>
        </Banner>
        <Banner tone="saved">
          <Text weight="bold" color="primaryText">
            Усе збережено в хмарі
          </Text>
          <Text variant="caption" color="primaryText">
            Востаннє збережено в хмару щойно
          </Text>
        </Banner>
        <Banner tone="info">
          <Text variant="caption" color="primaryText">
            Зміни з’являться в усіх записах цієї людини.
          </Text>
        </Banner>
        <Banner tone="warning" icon={Cloud}>
          <Text weight="bold" color="warningText">
            Потрібен інтернет для першого входу
          </Text>
          <Text variant="caption" color="warningText">
            Увімкніть Wi‑Fi або мобільний інтернет і натисніть кнопку ще раз.
          </Text>
        </Banner>
        <Banner tone="warning" icon={Cloud}>
          <Text weight="bold" color="warningText">
            Хмара тимчасово недоступна
          </Text>
          <Text variant="caption" color="warningText">
            Справа не у вашому телефоні. Зачекайте кілька хвилин і натисніть кнопку ще раз, а якщо не допоможе, напишіть
            Яні.
          </Text>
        </Banner>
        <Banner tone="danger" icon={Lock}>
          <Text weight="bold" color="dangerText">
            Цей акаунт не має доступу
          </Text>
          <Text variant="caption" color="dangerText">
            Спробуйте інший акаунт або напишіть Яні.
          </Text>
        </Banner>
      </Section>

      <Section title="SyncNotice">
        {SYNC_STATES.map((state) => (
          <View key={state.kind + ('stuck' in state && state.stuck ? '-stuck' : '')} style={{ gap: space.sm }}>
            <SyncLine state={state} />
            <SyncNotice state={state} onSignIn={noop} />
          </View>
        ))}
      </Section>

      <Section title="TextField">
        <Card style={{ padding: space.lg, gap: space.lg }}>
          <TextField label="Пацієнт" value={name} onChangeText={setName} placeholder="Введіть, як звати пацієнта" />
          <TextField label="Пацієнт" value="Коваль Ірина" onChangeText={noop} note="✓ Уже є в записах" />
          <TextField label="Номер телефону" value="099 000 00 13" onChangeText={noop} phone prefilled />
          <TextField
            label="Номер телефону"
            value="099 000"
            onChangeText={noop}
            phone
            error={phoneProblemText({ ok: false, problem: 'ukrainian_length' })}
          />
        </Card>
      </Section>

      <Section title="SearchField">
        <SearchField
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Прізвище або номер"
          accessibilityLabel="Прізвище або телефон"
        />
      </Section>

      <Section title="RadioOption">
        <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
          {['Коваль Ірина', 'Коваль Петро'].map((label) => (
            <RadioOption key={label} label={label} selected={label === radio} onPress={() => setRadio(label)} />
          ))}
          <RadioOption
            label="Інша людина"
            hint="Ввести нове ім’я"
            selected={radio === ''}
            onPress={() => setRadio('')}
          />
        </View>
      </Section>

      <Section title="CheckOption">
        <CheckOption
          label="Години"
          hint="09:00–16:00"
          checked={kitChecks.hours}
          onPress={() => setKitChecks({ ...kitChecks, hours: !kitChecks.hours })}
        />
        <CheckOption
          label="Перерви (2)"
          hint="10:00–10:15, 12:30–13:30"
          checked={kitChecks.breaks}
          onPress={() => setKitChecks({ ...kitChecks, breaks: !kitChecks.breaks })}
        />
        <CheckOption label="Сб" accessibilityLabel="Субота" checked={false} disabled onPress={noop} />
      </Section>

      <Section title="DayBreaks, CopyDaySheet">
        <Card style={{ padding: space.md, gap: space.md }}>
          <DayBreaks
            dayName="Пн"
            breaks={KIT_BREAKS}
            faults={[false, true]}
            onChange={noop}
            onRemove={noop}
            onUnfinished={noop}
          />
        </Card>
        <Button label="Відкрити CopyDaySheet" variant="outline" onPress={() => setCopyOpen(true)} />
        <CopyDaySheet visible={copyOpen} draft={KIT_ROOM} from={1} onCopy={noop} onClose={() => setCopyOpen(false)} />
      </Section>
      <Section title="ServiceAddons, ServiceRow">
        <ServiceAddons
          addons={kitAddons}
          addedId={null}
          onChange={(index, next) => setKitAddons(kitAddons.map((item, at) => (at === index ? next : item)))}
          onAdd={() =>
            setKitAddons([...kitAddons, { id: `kit-${kitAddons.length}`, name: '', minutes: '', price: '' }])
          }
          onRemove={(index) => setKitAddons(kitAddons.filter((_, at) => at !== index))}
        />
        <ServiceRow service={KIT_SERVICE} color="purple" addonCount={2} onPress={noop} />
        <ServiceRow service={{ ...KIT_SERVICE, hidden: true }} color="purple" addonCount={5} onPress={noop} />
      </Section>

      <Section title="TimeInput">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <TimeInput time={clock} accessibilityLabel="З" onChange={setClock} />
          <Text color="textMuted">–</Text>
          <TimeInput time="09:00" accessibilityLabel="До" invalid onChange={noop} />
        </View>
        <TimeInput time={clock} accessibilityLabel="Час" size="large" onChange={setClock} />
      </Section>

      <Section title="WeekStrip, MonthCalendar">
        <WeekStrip
          day={kitDay}
          today={today}
          isClosed={closedOnWeekend}
          pastDisabled
          onSelect={setKitDay}
          onOpenCalendar={noop}
        />
        <MonthCalendar selected={kitDay} today={today} isClosed={closedOnWeekend} pastDisabled onPick={setKitDay} />
      </Section>

      <Section title="ScreenHeader, BottomSheet, SheetBox, LeaveSheet">
        <ScreenHeader title="Обдзвонити на завтра" subtitle="Ср, 16 грудня · 7 записів" onBack={noop} />
        <Button label="Open BottomSheet" variant="secondary" onPress={() => setSheetOpen(true)} />
        <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Скасувати запис?">
          <SheetBox>
            <Text variant="emphasis" weight="bold">
              Коваль Ірина
            </Text>
            <Text>Вт, 15 грудня · 08:00</Text>
            <Text variant="caption" color="textMuted">
              Гастроскопія
            </Text>
          </SheetBox>
          <Button label="Так, скасувати" variant="danger" size="large" onPress={() => setSheetOpen(false)} />
          <Button label="Ні, залишити" variant="outline" size="large" onPress={() => setSheetOpen(false)} />
        </BottomSheet>
        <SheetBox tone="warning">
          <Text variant="caption" weight="bold" color="warningText">
            ⚠ На цей час уже є записи:
          </Text>
          <Text>12:00 Кравець Ніна</Text>
        </SheetBox>
        <Button label="Open LeaveSheet" variant="secondary" onPress={() => setLeaveOpen(true)} />
        <LeaveSheet
          visible={leaveOpen}
          subtitle="Зміни послуги не збережені."
          onLeave={() => setLeaveOpen(false)}
          onStay={() => setLeaveOpen(false)}
        />
      </Section>

      <Section title="AffectedVisits">
        {/* The screens pass the visits in time order; the same offset in every startsAt keeps the text order right. */}
        <AffectedVisits
          visits={[...appointments].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 4)}
          withWeekday
        />
      </Section>

      <Section title="NavRow, IconCircle">
        <Card>
          <NavRow icon={Lock} title="Закрити день або час" detail="Вихідний, відпустка, свято" onPress={noop} />
          <NavRow icon={User} title="Акаунт" detail="mama@example.com" onPress={noop} />
        </Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <IconCircle icon={Clock} />
          <IconCircle icon={Phone} color="dangerText" background="dangerSoft" />
          <IconCircle icon={Calendar} size="large" />
        </View>
      </Section>

      <Section title="NameRow">
        <Card style={{ padding: space.lg }}>
          <NameRow name="Коваль Ірина" action={<Button label="Перенести ›" variant="soft" onPress={noop} />} />
        </Card>
        <Card style={{ padding: space.lg }}>
          <NameRow
            name="Коваль Ірина"
            onOpen={noop}
            action={<IconButton icon={Phone} accessibilityLabel="Подзвонити" onPress={noop} />}
          />
        </Card>
        <Card style={{ padding: space.lg }}>
          <NameRow
            name="Бондар Оксана Іванівна"
            size="large"
            action={<Button label="Змінити" variant="soft" onPress={noop} />}
          />
        </Card>
      </Section>

      <Section title="ServicePicker (Grid)">
        <ServicePicker mode="one" selectedIds={[kitServiceId]} currentId="svc-colono" onPress={setKitServiceId} />
      </Section>

      <Section title="FreeTimes (Grid)">
        <FreeTimes day={today} times={KIT_TIMES} selected={kitTime} onPick={setKitTime} />
      </Section>

      <Section title="NoFreeTimeCard">
        {(['full', 'closed', 'blocked', 'passed', 'too_long'] as const).map((reason) => (
          <NoFreeTimeCard key={reason} day={today} roomName="Ендоскопія" reason={reason} />
        ))}
      </Section>

      <Section title="Hint">
        <View ref={hintTarget} collapsable={false}>
          <Button label="Показати підказку" variant="outline" onPress={() => setHintOpen(true)} />
        </View>
        <Hint
          visible={hintOpen}
          target={hintTarget}
          title="Новий запис"
          body="Натисніть, щоб записати пацієнта."
          onDismiss={() => setHintOpen(false)}
        />
      </Section>

      <Section title="UndoToast">
        <UndoToast
          key={toastKey}
          text="Бондар перенесено на"
          detail="Чт, 17 грудня, 10:20"
          seconds={UNDO_TOAST_SEC}
          onUndo={() => setToastKey(toastKey + 1)}
          onEnd={noop}
        />
        <UndoToast text="Запис Бондар скасовано" detail={null} seconds={UNDO_TOAST_SEC} onUndo={noop} onEnd={noop} />
      </Section>

      <Section title="Long text (check at the largest font)">
        <Card style={{ padding: space.lg, gap: space.sm }}>
          <NameRow name={LONG_NAME} action={<Button label="Перенести ›" variant="soft" onPress={noop} />} />
          <RoomChip label={LONG_SERVICE} color="purple" />
          <ButtonRow>
            <Button label="Передзвонити" icon={Phone} onPress={noop} />
            <Button label="Так, підтвердив" variant="outline" onPress={noop} />
          </ButtonRow>
        </Card>
      </Section>

      <Section title="Control page">
        <Button label="Open the control page" variant="secondary" onPress={() => router.push('/dev/control')} />
      </Section>
    </ToastScrollView>
  );
};

const UiKitRoute = () => (__DEV__ ? <UiKitScreen /> : <Redirect href="/" />);

export default UiKitRoute;
