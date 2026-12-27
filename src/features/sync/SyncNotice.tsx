import { Check, Clock, Cloud, Hourglass, Lock, TriangleAlert, type LucideIcon } from 'lucide-react-native';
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

/** The title and icon of each banner of the day (13.5–13.8); "Акаунт" (12.1) names the state the same way. */
export const TROUBLE_TITLES: Readonly<Record<Trouble, { title: string; icon: LucideIcon | undefined }>> = {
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
  onReport: () => void;
};

/** The banner of a state the cloud is in, under the day's header (13.5–13.8); nothing when all is saved. */
export const SyncNotice = ({ state, onSignIn, onReport }: NoticeProps) => {
  const { space } = useTheme();
  const { state: auth } = useAuth();
  const signInProblem = auth.kind === 'signedIn' ? auth.signInProblem : undefined;
  const report = (label: string) => (
    <Button label={label} variant={state.kind === 'failed' ? 'danger' : 'outline'} size="large" onPress={onReport} />
  );
  switch (state.kind) {
    case 'saved':
      return null;
    case 'offline':
      return (
        <Banner
          tone="warning"
          icon={TROUBLE_TITLES.offline.icon}
          action={state.stuck ? report('Надіслати звіт Яні') : undefined}
        >
          <Text weight="bold" color="warningText">
            {TROUBLE_TITLES.offline.title}
          </Text>
          <Text variant="caption" color="warningText">
            Записи збережені на телефоні й відправляться в хмару самі, щойно з’явиться інтернет.
          </Text>
        </Banner>
      );
    case 'cloudDown':
      return (
        <Banner
          tone="warning"
          icon={TROUBLE_TITLES.cloudDown.icon}
          action={state.stuck ? report('Надіслати звіт Яні') : undefined}
        >
          <Text weight="bold" color="warningText">
            {TROUBLE_TITLES.cloudDown.title}
          </Text>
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
          action={
            <View style={{ gap: space.sm }}>
              <Button label="Увійти через Google" variant="danger" size="large" onPress={onSignIn} />
              {state.stuck && report('Надіслати звіт Яні')}
            </View>
          }
        >
          <Text weight="bold" color="dangerText">
            {TROUBLE_TITLES.relogin.title}
          </Text>
          <Text variant="caption" color="dangerText">
            {signInProblem
              ? RELOGIN_TEXTS[signInProblem]
              : 'Записи на телефоні не губляться. Після входу вони відправляться самі.'}
          </Text>
        </Banner>
      );
    case 'failed':
      return (
        <Banner tone="danger" action={report('Надіслати звіт')}>
          <Text weight="bold" color="dangerText">
            {TROUBLE_TITLES.failed.title}
          </Text>
          <Text variant="caption" color="dangerText">
            Записи є на телефоні, працювати можна далі. Надішліть звіт Яні — вона подивиться.
          </Text>
        </Banner>
      );
  }
};
