import { Check, Clock, Cloud, Hourglass, Lock, TriangleAlert, type LucideIcon } from '@/ui/icons';
import { View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import type { SignInProblem } from '@/features/auth/open';
import { useTheme } from '@/theme/theme';
import { Banner } from '@/ui/Banner';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

import { headerLineOf, type SyncState } from './syncView';

/** The line under the day's title (2.1, 13.5–13.8): what the cloud has of the phone's records. */
export const SyncLine = ({ state }: { state: SyncState }) => {
  const { colors, size, space } = useTheme();
  const color =
    state.kind === 'saved'
      ? 'primaryText'
      : state.kind === 'offline' || state.kind === 'cloudDown'
        ? 'warningText'
        : 'dangerText';
  const Icon = state.kind === 'saved' ? Check : color === 'warningText' ? Hourglass : TriangleAlert;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      <Icon size={size.iconSmall} color={colors[color]} />
      <Text variant="caption" weight="semibold" color={color} accessibilityLiveRegion="polite">
        {headerLineOf(state)}
      </Text>
    </View>
  );
};

type Trouble = Exclude<SyncState['kind'], 'saved'>;

/** The title and icon of each banner (13.5–13.8). */
const TROUBLE_TITLES: Readonly<Record<Trouble, { title: string; icon: LucideIcon | undefined }>> = {
  offline: { title: 'Немає інтернету', icon: Clock },
  cloudDown: { title: 'Хмара тимчасово недоступна', icon: Cloud },
  relogin: { title: 'Потрібно увійти знову', icon: Lock },
  failed: { title: 'Не вдалося зберегти в хмару', icon: undefined },
};

/** What the "sign in again" banner says (13.6), after a tap that did not go through too. */
const RELOGIN_TEXTS: Readonly<Record<SignInProblem, string>> = {
  offline: 'Немає інтернету. Увійдіть, коли він з’явиться. Записи на телефоні не губляться.',
  cloudDown: 'Хмара тимчасово недоступна. Спробуйте увійти пізніше. Записи на телефоні не губляться.',
  noAccess: 'Цей акаунт не має доступу. Увійдіть іншим акаунтом або напишіть Яні.',
  failed: 'Не вдалося увійти. Спробуйте ще раз, а якщо не допоможе, напишіть Яні.',
};

type NoticeProps = {
  state: SyncState;
  onSignIn: () => void;
  /** A line under the title: "Акаунт" says how much waits. */
  note?: string | null;
};

/** Said where a report button used to be: the report goes by itself (`sendSyncReport`). */
export const REPORTED = 'Яна отримає звіт про це автоматично.';

/** The banner of a state the cloud is in, under the day's header (13.5–13.8) and on "Акаунт": what is
 * wrong and what to do; nothing when all is saved. */
export const SyncNotice = ({ state, onSignIn, note = null }: NoticeProps) => {
  const { state: auth } = useAuth();
  const signInProblem = auth.kind === 'signedIn' ? auth.signInProblem : undefined;
  switch (state.kind) {
    case 'saved':
      return null;
    case 'offline':
      return (
        <Banner tone="warning" icon={TROUBLE_TITLES.offline.icon}>
          <Text weight="bold" color="warningText">
            {TROUBLE_TITLES.offline.title}
          </Text>
          {note !== null && (
            <Text variant="caption" weight="semibold" color="warningText">
              {note}
            </Text>
          )}
          <Text variant="caption" color="warningText">
            Записи збережені на телефоні й відправляться в хмару самі, щойно з’явиться інтернет.
          </Text>
          {state.stuck && (
            <Text variant="caption" color="warningText">
              {REPORTED}
            </Text>
          )}
        </Banner>
      );
    case 'cloudDown':
      return (
        // Its text already says Yana is told, so a day on the report goes with no line of its own.
        <Banner tone="warning" icon={TROUBLE_TITLES.cloudDown.icon}>
          <Text weight="bold" color="warningText">
            {TROUBLE_TITLES.cloudDown.title}
          </Text>
          {note !== null && (
            <Text variant="caption" weight="semibold" color="warningText">
              {note}
            </Text>
          )}
          <Text variant="caption" color="warningText">
            Записи на телефоні в безпеці, працювати можна далі. Яна отримає сповіщення.
          </Text>
        </Banner>
      );
    case 'relogin':
      return (
        <Banner
          tone="danger"
          icon={TROUBLE_TITLES.relogin.icon}
          action={<Button label="Увійти через Google" variant="danger" size="large" onPress={onSignIn} />}
        >
          <Text weight="bold" color="dangerText">
            {TROUBLE_TITLES.relogin.title}
          </Text>
          {note !== null && (
            <Text variant="caption" weight="semibold" color="dangerText">
              {note}
            </Text>
          )}
          <Text variant="caption" color="dangerText">
            {signInProblem
              ? RELOGIN_TEXTS[signInProblem]
              : 'Записи на телефоні не губляться. Після входу вони відправляться самі.'}
          </Text>
          {state.stuck && (
            <Text variant="caption" color="dangerText">
              {REPORTED}
            </Text>
          )}
        </Banner>
      );
    case 'failed':
      return (
        <Banner tone="danger">
          <Text weight="bold" color="dangerText">
            {TROUBLE_TITLES.failed.title}
          </Text>
          {note !== null && (
            <Text variant="caption" weight="semibold" color="dangerText">
              {note}
            </Text>
          )}
          <Text variant="caption" color="dangerText">
            Записи є на телефоні, працювати можна далі. {REPORTED}
          </Text>
        </Banner>
      );
  }
};
