import { Check, Clock } from '@/ui/icons';
import { useState } from 'react';
import { View } from 'react-native';

import { waitingOf } from '@/data/queue';
import { useData } from '@/data/store';
import { useAuth, useSignedInEmail } from '@/features/auth/AuthProvider';
import { forgetWipeOwed, markWipeOwed } from '@/features/auth/clearPhone';
import { reportError } from '@/features/crashes/reportProblem';
import { useSync } from '@/features/sync/SyncProvider';
import { TROUBLE_TITLES } from '@/features/sync/SyncNotice';
import { formatLastSynced, waitOutlookOf, type SyncState } from '@/features/sync/syncView';
import { countChanges, pluralUk } from '@/format/plural';
import { joinWithDots } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useTheme, useThemePreference, type ThemePreference } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomBar } from '@/ui/BottomBar';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';
import { ToastScrollView } from '@/features/undo/ToastScroll';

const THEMES: readonly { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Світла' },
  { value: 'dark', label: 'Темна' },
  { value: 'system', label: 'Як у телефоні' },
];

/** "Зараз 2 зміни чекають інтернету." (13.12) */
const waitingSentence = (pending: number) =>
  `Зараз ${countChanges(pending)} ${pluralUk(pending, ['чекає', 'чекають', 'чекають'])} інтернету. Увімкніть Wi‑Fi або мобільний інтернет.`;

/** Whether everything is in the cloud (12.1), or how much waits (13.12). */
const CloudBanner = ({
  state,
  pending,
  lastSyncedAt,
}: {
  state: SyncState;
  pending: number;
  lastSyncedAt: number | null;
}) => {
  // "щойно" is measured from when the screen opened: a sync while it shows only makes it more so.
  const [openedAt] = useState(() => Date.now());
  if (state.kind === 'saved' && pending === 0) {
    return (
      <Banner tone="saved">
        <Text weight="bold" color="primaryText">
          Усе збережено в хмарі
        </Text>
        {lastSyncedAt !== null && (
          <Text variant="caption" color="primaryText">
            Останнє збереження в хмару — {formatLastSynced(lastSyncedAt, openedAt)}
          </Text>
        )}
      </Banner>
    );
  }
  const danger = state.kind === 'relogin' || state.kind === 'failed';
  const color = danger ? 'dangerText' : 'warningText';
  const trouble = state.kind === 'saved' ? null : TROUBLE_TITLES[state.kind];
  // A short send of fresh changes: only how many wait. A state the cloud is in: its title, as on the day.
  const waiting = pending > 0 ? joinWithDots('Ще не збережено в хмарі', countChanges(pending)) : null;
  return (
    <Banner tone={danger ? 'danger' : 'warning'} icon={trouble ? trouble.icon : Clock}>
      {trouble && (
        <Text weight="bold" color={color}>
          {trouble.title}
        </Text>
      )}
      {waiting !== null && (
        <Text variant={trouble ? 'caption' : 'body'} weight={trouble ? undefined : 'bold'} color={color}>
          {waiting}
        </Text>
      )}
    </Banner>
  );
};

// "Акаунт" (12.1): who is signed in, whether everything is in the cloud, the theme and "Вийти" (12.2).
// While changes wait for the cloud, "Вийти" only explains why not yet (13.12); after a sign-out the
// records leave the phone, and the next sign-in restores them from the cloud. Changes the cloud refused
// do not hold the sign-out: they stay on the phone, and the sheet says so and offers the report.
const Account = () => {
  const router = useGuardedRouter();
  const { space } = useTheme();
  const { preference, setPreference } = useThemePreference();
  const [sheet, setSheet] = useState<'confirm' | 'blocked' | 'failed' | null>(null);
  // Changes the cloud refused, as counted when the sign-out was asked for.
  const [refused, setRefused] = useState(0);
  const { signIn, signOut } = useAuth();
  const { countQueued } = useData();
  const sync = useSync();
  // Whether waiting sends the changes: no internet passes, a cloud that refuses them now does not.
  const wait = waitOutlookOf(sync.status, sync.queued);
  const email = useSignedInEmail();

  const askToLeave = async () => {
    const queued = await countQueued();
    if (waitingOf(queued) === 0) {
      setRefused(queued.refused);
      setSheet('confirm');
      return;
    }
    sync.syncNow();
    setSheet('blocked');
  };

  const leave = async () => {
    // A change made since the sheet opened stays on the phone until it reaches the cloud.
    if (waitingOf(await countQueued()) > 0) {
      setSheet('blocked');
      return;
    }
    setSheet(null);
    // The gate of the root layout drops every screen of the app and opens the sign-in screen, which takes
    // the records off the phone (`useClearPhone`) and offers it again if it fails. A mark that cannot be
    // kept throws here, before the session ends, and `fail` says so.
    markWipeOwed();
    if (!(await signOut())) forgetWipeOwed();
  };

  // Still signed in, with nothing lost: the sheet says so and what to do, so the tap is never ignored.
  const fail = (error: unknown) => {
    reportError('Could not sign out', error);
    setSheet('failed');
  };
  const tryLeave = () => {
    askToLeave().catch(fail);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Акаунт" onBack={() => router.back()} />
      <ToastScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}>
        <Card style={{ padding: space.lg }}>
          <Text variant="caption" weight="semibold" color="textMuted">
            Ви увійшли через Google
          </Text>
          <Text variant="emphasis" weight="bold">
            {email}
          </Text>
        </Card>
        <CloudBanner state={sync.state} pending={sync.queued.pending} lastSyncedAt={sync.status.lastSyncedAt} />
        <Card style={{ padding: space.lg, gap: space.md }}>
          <Text weight="bold">Тема</Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {THEMES.map(({ value, label }) => (
              <Button
                key={value}
                label={label}
                checked={preference === value}
                icon={preference === value ? Check : undefined}
                variant={preference === value ? 'picked' : 'outline'}
                onPress={() => setPreference(value)}
              />
            ))}
          </View>
        </Card>
      </ToastScrollView>
      <BottomBar>
        <Button label="Вийти з акаунта" variant="dangerSoft" size="large" onPress={tryLeave} />
      </BottomBar>

      <BottomSheet visible={sheet === 'confirm'} onClose={() => setSheet(null)} title="Вийти з акаунта?">
        <SheetBox>
          <Text>
            Записи залишаться в хмарі, а з цього телефона зникнуть. Щоб знову їх побачити, увійдіть через Google — вони
            відновляться.
          </Text>
          {refused > 0 && (
            <Text color="dangerText">
              Хмара не прийняла частину змін ({countChanges(refused)}). Тільки вони залишаться на цьому телефоні.
              Надішліть звіт Яні — вона подивиться.
            </Text>
          )}
        </SheetBox>
        {refused > 0 && <Button label="Надіслати звіт Яні" variant="outline" size="large" onPress={sync.sendReport} />}
        <Button
          label="Так, вийти з акаунта"
          variant="danger"
          size="large"
          onPress={() => {
            leave().catch(fail);
          }}
        />
        <Button label="Ні, залишитися" variant="outline" size="large" onPress={() => setSheet(null)} />
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'failed'}
        onClose={() => setSheet(null)}
        title="Не вдалося вийти з акаунта"
        subtitle="Ви ще в акаунті, записи на місці. Спробуйте ще раз. Якщо не вийде, надішліть звіт Яні."
      >
        <Button label="Спробувати ще раз" variant="primary" size="large" onPress={tryLeave} />
        <Button label="Надіслати звіт Яні" variant="outline" size="large" onPress={sync.sendReport} />
        <Button label="Зрозуміло" variant="outline" size="large" onPress={() => setSheet(null)} />
      </BottomSheet>

      <BottomSheet visible={sheet === 'blocked'} onClose={() => setSheet(null)} title="Поки що вийти не можна">
        {sync.state.kind === 'relogin' ? (
          // Waiting cannot help an expired sign-in: only signing in again sends the changes.
          <>
            <SheetBox>
              <Text>
                Потрібно увійти знову. Записи на телефоні не губляться. Після входу вони відправляться самі, і тоді
                можна буде вийти.
              </Text>
            </SheetBox>
            <Button
              label="Увійти через Google"
              size="large"
              onPress={() => {
                setSheet(null);
                void signIn();
              }}
            />
          </>
        ) : wait.kind === 'refused' ? (
          // Waiting cannot help either: the cloud answers the changes with an error until Yana looks.
          <>
            <SheetBox>
              <Text>
                Хмара не приймає зміни, тому чекати не допоможе. Записи на телефоні не губляться. Надішліть звіт Яні —
                вона подивиться, і тоді можна буде вийти.
              </Text>
            </SheetBox>
            <Button label="Надіслати звіт Яні" size="large" onPress={sync.sendReport} />
          </>
        ) : (
          <SheetBox>
            <Text>
              {[
                'Спершу дочекайтеся, поки все збережеться в хмарі. Потім можна буде вийти.',
                ...(wait.kind === 'offline' ? [waitingSentence(wait.waiting)] : []),
              ].join('\n\n')}
            </Text>
          </SheetBox>
        )}
        <Button
          label="Зрозуміло"
          variant={sync.state.kind === 'relogin' || wait.kind === 'refused' ? 'outline' : 'primary'}
          size="large"
          onPress={() => setSheet(null)}
        />
      </BottomSheet>
    </View>
  );
};

export default Account;
