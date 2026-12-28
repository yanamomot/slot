import * as Application from 'expo-application';
import Storage from 'expo-sqlite/kv-store';
import { Download } from '@/ui/icons';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, View } from 'react-native';

import { apkLink, latestRelease } from '@/data/cloud/releases';
import type { Release } from '@/data/release';
import { useData } from '@/data/store';
import { waitingOf } from '@/data/queue';
import { reportError } from '@/features/crashes/reportProblem';
import { useSync } from '@/features/sync/SyncProvider';
import { waitOutlookOf } from '@/features/sync/syncView';
import { dayKeyOf, type DayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { ButtonRow } from '@/ui/ButtonRow';
import { ProgressBar } from '@/ui/ProgressBar';
import { SheetBox } from '@/ui/SheetBox';
import { Text } from '@/ui/Text';

import { deleteDownloadedApks, downloadApk, openInstaller, type DownloadProgress } from './installApk';
import { isCheckDue, isNewer, isPutOff } from './release';

// "Є нова версія застосунку" (13.9) at the top of the day. A new APK waits until no change is waiting
// for the cloud, so nothing typed on this phone is lost if the install goes wrong; a change the cloud
// refused does not hold it, and the update may be its fix. While the cloud answers with an error the
// wait would never end, so she may update at once: an install keeps the records on the phone. The first
// time, a note says that Android will ask to allow installs from this app.

type Step =
  | { kind: 'offered' }
  | { kind: 'failed' }
  | { kind: 'waiting' }
  | { kind: 'explain' }
  | { kind: 'downloading'; progress: DownloadProgress | null };

const EXPLAINED_KEY = 'apk-install-explained';

/** Downloads the APK and opens Android's installer, showing each step; a tap shows the bar at once, a
 * start after the wait once the link is there. `cancel`: "Пізніше" during the download. */
const install = async (release: Release, show: (step: Step) => void, cancel: AbortSignal) => {
  try {
    const link = await apkLink(release);
    // "Пізніше" while the link was coming, or as the download ended: the notice already shows "Оновити".
    if (cancel.aborted) return;
    show({ kind: 'downloading', progress: null });
    const apk = await downloadApk(link, release.apk, (progress) => show({ kind: 'downloading', progress }), cancel);
    if (cancel.aborted) return;
    await openInstaller(apk);
    // Back out of the installer without installing: "Оновити" is there for another go.
    show({ kind: 'offered' });
  } catch (error) {
    // She stopped it herself: nothing failed.
    if (cancel.aborted) {
      show({ kind: 'offered' });
      return;
    }
    // A stall or no internet. No retry by itself: she tries again with "Оновити" once the internet is back.
    reportError('Could not install the new version', error);
    show({ kind: 'failed' });
  }
};

export const UpdateNotice = () => {
  const { queued, status } = useSync();
  const { now } = useData();
  const { space } = useTheme();
  const [release, setRelease] = useState<Release | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'offered' });
  const [putOffOn, setPutOffOn] = useState<DayKey | null>(null);
  // The download under way, for "Пізніше" to stop it.
  const download = useRef<AbortController | null>(null);
  // One download at a time: a wait that ends again, or "Оновити зараз" while the link is still coming,
  // must not start a second one into the same file.
  const run = (next: Release) => {
    if (download.current !== null) return;
    const controller = new AbortController();
    download.current = controller;
    void install(next, setStep, controller.signal).finally(() => {
      download.current = null;
    });
  };
  const putOff = () => {
    download.current?.abort();
    // Leaving the wait too, so the update does not start by itself once all is saved.
    setStep({ kind: 'offered' });
    setPutOffOn(dayKeyOf(now));
  };

  // The app can stay in memory for days, so a return to it asks again, though not every time. The day
  // screen stays mounted under the other tabs.
  useEffect(() => {
    // Only at the start: a later return must not delete a download under way.
    try {
      deleteDownloadedApks();
    } catch (error: unknown) {
      reportError('Could not delete the downloaded updates', error);
    }
    let checkedAt: number | null = null;
    const check = () => {
      if (!isCheckDue(checkedAt, Date.now())) return;
      checkedAt = Date.now();
      latestRelease().then(
        (latest) => {
          if (latest !== null && isNewer(latest, Application.nativeBuildVersion)) setRelease(latest);
        },
        // Offline or the cloud asleep: the next return to the app asks again.
        (error: unknown) => {
          checkedAt = null;
          console.warn('Could not check for a new version', error);
        },
      );
    };
    check();
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') check();
    });
    return () => {
      appState.remove();
      // Gone from the restore screen: its download must not run on beside the next one.
      download.current?.abort();
    };
  }, []);

  // Held in state: read once from storage, then changed together with it.
  const [explained, setExplained] = useState(() => Storage.getItemSync(EXPLAINED_KEY) !== null);
  const start = (next: Release) => {
    if (!explained) {
      setStep({ kind: 'explain' });
      return;
    }
    setStep({ kind: 'downloading', progress: null });
    run(next);
  };

  // "Оновлення почнеться саме": once every change is in the cloud. The first time the note comes first,
  // so it shows straight from the wait; after that the download starts here.
  const saved = step.kind === 'waiting' && waitingOf(queued) === 0;
  const startAfterWait = useEffectEvent(() => {
    if (release !== null) run(release);
  });
  // The cloud refuses the changes: waiting will not send them, so the wait offers to update at once.
  const stuck = step.kind === 'waiting' && waitOutlookOf(status, queued).kind === 'refused';
  useEffect(() => {
    if (saved && explained) startAfterWait();
  }, [saved, explained]);
  const explaining = step.kind === 'explain' || (saved && !explained);

  if (release === null || isPutOff(putOffOn, now)) return null;

  return (
    <View style={{ paddingTop: space.lg, paddingHorizontal: space.lg }}>
      <Banner
        tone="info"
        icon={Download}
        action={
          step.kind === 'downloading' ? (
            <View style={{ gap: space.md }}>
              <ProgressBar
                done={step.progress?.done ?? 0}
                total={step.progress?.total ?? 0}
                accessibilityLabel="Завантаження оновлення"
              />
              <Button label="Пізніше" variant="outline" size="large" onPress={putOff} />
            </View>
          ) : stuck ? (
            <ButtonRow>
              <Button label="Оновити зараз" size="large" onPress={() => start(release)} />
              <Button label="Пізніше" variant="outline" size="large" onPress={putOff} />
            </ButtonRow>
          ) : step.kind === 'waiting' ? (
            <Button label="Пізніше" variant="outline" size="large" onPress={putOff} />
          ) : (
            <ButtonRow>
              <Button
                label="Оновити"
                size="large"
                onPress={() => (waitingOf(queued) > 0 ? setStep({ kind: 'waiting' }) : start(release))}
              />
              <Button label="Пізніше" variant="outline" size="large" onPress={putOff} />
            </ButtonRow>
          )
        }
      >
        <Text weight="bold" color="primaryText">
          Є нова версія застосунку
        </Text>
        <Text variant="caption" color="primaryText">
          {stuck
            ? 'Хмара зараз не приймає зміни, тому чекати можна довго. Оновлення не стирає записи на телефоні, можна оновити зараз.'
            : step.kind === 'waiting'
              ? 'Спершу дочекайтеся, поки все збережеться в хмарі. Оновлення почнеться саме.'
              : step.kind === 'failed'
                ? 'Не вдалося завантажити оновлення. Записи не губляться. Перевірте інтернет і натисніть «Оновити» ще раз.'
                : step.kind === 'downloading'
                  ? 'Завантажуємо оновлення…'
                  : 'Оновлення займе хвилину. Телефон попросить підтвердити встановлення.'}
        </Text>
      </Banner>

      <BottomSheet
        visible={explaining}
        onClose={() => setStep({ kind: 'offered' })}
        title="Android попросить дозволити встановлення з цього застосунку"
      >
        <SheetBox>
          <Text>Це потрібно один раз.</Text>
        </SheetBox>
        <Button
          label="Продовжити"
          size="large"
          onPress={() => {
            Storage.setItemSync(EXPLAINED_KEY, 'yes');
            setExplained(true);
            setStep({ kind: 'downloading', progress: null });
            run(release);
          }}
        />
      </BottomSheet>
    </View>
  );
};
