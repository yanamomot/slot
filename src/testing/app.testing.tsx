import { useEffect, useRef, type ReactNode } from 'react';

import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ClockProvider, useClock } from '@/data/clock';
import type { LocalDb } from '@/data/db/local';
import { migrate } from '@/data/db/migrate';
import { nodeDb } from '@/data/db/nodeDb.testing';
import { EMPTY_DATA, loadAll, saveChanges, type StoredData } from '@/data/db/repository';
import { DEMO_NOW, demoData } from '@/data/demo';
import { DataProvider, useData } from '@/data/store';
import { UndoProvider, useUndo } from '@/data/undo';
import { ThemeProvider } from '@/theme/theme';
import { ToastAreaProvider } from '@/ui/toastArea';
import { UndoToast } from '@/ui/UndoToast';

/** The demo day in a SQLite of Node, as the app holds it on the phone after "slot://dev/reset". `failNext`
 * makes the next writes fail, as a full phone would. */
export const demoDatabase = async (data: StoredData = demoData) => {
  const node = nodeDb();
  await migrate(node);
  await saveChanges(node, EMPTY_DATA, data);
  let failing = 0;
  const db: LocalDb = {
    ...node,
    withTransactionAsync: async (task) => {
      if (failing > 0) {
        failing -= 1;
        throw new Error('database or disk is full');
      }
      return node.withTransactionAsync(task);
    },
  };
  return {
    db,
    initial: await loadAll(node),
    read: () => loadAll(node),
    failNext: (times = 1) => {
      failing = times;
    },
  };
};

export type DemoDatabase = Awaited<ReturnType<typeof demoDatabase>>;

/** The visit as the database holds it now. */
export const visitIn = async (database: DemoDatabase, id: string) => {
  const found = (await database.read()).appointments.find((item) => item.id === id);
  if (!found) throw new Error('The visit is gone');
  return found;
};

const demoIds = new Set(demoData.appointments.map(({ id }) => id));

/** The active visits a test has booked: the ones the demo day did not come with. */
export const bookedIn = async (database: DemoDatabase) =>
  (await database.read()).appointments.filter((item) => !demoIds.has(item.id) && item.status === 'active');

type Pin = (moment: string | null) => void;

/** Moves the pinned clock of a test, as time passing on the phone; `attach` takes the pin of the app. */
const testClock = () => {
  let pinOfApp: Pin | null = null;
  return {
    attach: (pin: Pin) => {
      pinOfApp = pin;
    },
    set: (moment: string) => {
      if (!pinOfApp) throw new Error('The clock is set once the app has drawn');
      pinOfApp(moment);
    },
  };
};

type TestClock = ReturnType<typeof testClock>;

/** The clock pinned to the demo moment before anything is drawn, as the Maestro flows pin it. */
const DemoClock = ({ clock, children }: { clock: TestClock; children: ReactNode }) => {
  const { pinned, pin } = useClock();
  const first = useRef(true);
  useEffect(() => {
    clock.attach(pin);
    if (first.current) pin(DEMO_NOW);
    first.current = false;
  }, [clock, pin]);
  return pinned === null ? null : children;
};

/** How a test answers «Не вдалося зберегти на телефоні»: «Спробувати ще раз» or «Закрити без збереження».
 * The save waits for the answer, and a tap in a test waits for its save, so the answer is given at once. */
export type SaveFailedAnswer = 'retry' | 'dismiss';

/** «Не вдалося зберегти на телефоні» as a test sees it: `count` of the times it was asked, and
 * `meanwhile`, what happens before she answers (the clock goes on, a sync comes in). */
const saveFailedSheet = () => {
  let asked = 0;
  let meanwhile: () => void = () => undefined;
  return {
    get count() {
      return asked;
    },
    set meanwhile(run: () => void) {
      meanwhile = run;
    },
    /** The sheet opened: counts it and runs what happens meanwhile. */
    opened: () => {
      asked += 1;
      meanwhile();
    },
  };
};

type SaveFailedSheet = ReturnType<typeof saveFailedSheet>;

/** The "Відмінити" toast of the root layout, over whatever screen is open. */
const UndoToastHost = () => {
  const { undoOffer, dismissUndo } = useUndo();
  return undoOffer ? (
    <UndoToast
      key={undoOffer.key}
      text={undoOffer.text}
      detail={undoOffer.detail}
      seconds={60}
      onUndo={undoOffer.undo}
      onEnd={dismissUndo}
    />
  ) : null;
};

/** «Не вдалося зберегти на телефоні» of the root layout, answered as the test says. */
const AnswerSaveFailed = ({ answer, sheet }: { answer: SaveFailedAnswer; sheet: SaveFailedSheet }) => {
  const { saveFailed, retrySave, dismissSaveFailed } = useData();
  useEffect(() => {
    if (!saveFailed) return;
    sheet.opened();
    if (answer === 'retry') retrySave();
    else dismissSaveFailed();
  }, [saveFailed, answer, sheet, retrySave, dismissSaveFailed]);
  return null;
};

/** A phone screen with no system bars over it, for the safe area a screen keeps clear of. */
const PHONE = { frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

/** The providers of the root layout a screen test needs: the safe area, theme, the demo clock, undo, the data of the
 * database, the toast area with the "Відмінити" toast and `answer` to a failed save. The cloud, the calls and the sign-in stay
 * out: a test mocks what its screens read of them. `restored` false: a phone still waiting for the cloud's records. */
export const appUnderTest = (
  { db, initial }: DemoDatabase,
  answer: SaveFailedAnswer = 'dismiss',
  { restored = true }: { restored?: boolean } = {},
) => {
  const saveFailed = saveFailedSheet();
  const clock = testClock();
  const AppWrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={PHONE}>
      <ThemeProvider>
        <ClockProvider>
          <DemoClock clock={clock}>
            <UndoProvider>
              <DataProvider db={db} initial={initial} restored={restored}>
                <ToastAreaProvider>
                  {children}
                  <UndoToastHost />
                </ToastAreaProvider>
                <AnswerSaveFailed answer={answer} sheet={saveFailed} />
              </DataProvider>
            </UndoProvider>
          </DemoClock>
        </ClockProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
  return { wrapper: AppWrapper, clock, saveFailed };
};
