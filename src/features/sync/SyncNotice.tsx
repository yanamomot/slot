import { Check, Clock, Cloud, Hourglass, Lock, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';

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
      <Text variant="caption" weight="semibold" color={color}>
        {headerLineOf(state)}
      </Text>
    </View>
  );
};

type NoticeProps = {
  state: SyncState;
  onSignIn: () => void;
  onReport: () => void;
};

/** The banner of a state the cloud is in, under the day's header (13.5–13.8); nothing when all is saved. */
export const SyncNotice = ({ state, onSignIn, onReport }: NoticeProps) => {
  const report = (label: string) => (
    <Button label={label} variant={state.kind === 'failed' ? 'danger' : 'outline'} size="large" onPress={onReport} />
  );
  switch (state.kind) {
    case 'saved':
      return null;
    case 'offline':
      return (
        <Banner tone="warning" icon={Clock} action={state.stuck ? report('Надіслати звіт Яні') : undefined}>
          <Text weight="bold" color="warningText">
            Немає інтернету
          </Text>
          <Text variant="caption" color="warningText">
            Записи збережені на телефоні й відправляться в хмару самі, щойно з’явиться інтернет.
          </Text>
        </Banner>
      );
    case 'cloudDown':
      return (
        <Banner tone="warning" icon={Cloud} action={state.stuck ? report('Надіслати звіт Яні') : undefined}>
          <Text weight="bold" color="warningText">
            Хмара тимчасово недоступна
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
          icon={Lock}
          action={<Button label="Увійти через Google" variant="danger" size="large" onPress={onSignIn} />}
        >
          <Text weight="bold" color="dangerText">
            Потрібно увійти знову
          </Text>
          <Text variant="caption" color="dangerText">
            Записи на телефоні не губляться. Після входу вони відправляться самі.
          </Text>
        </Banner>
      );
    case 'failed':
      return (
        <Banner tone="danger" action={report('Надіслати звіт')}>
          <Text weight="bold" color="dangerText">
            Не вдалося зберегти в хмару
          </Text>
          <Text variant="caption" color="dangerText">
            Записи є на телефоні, працювати можна далі. Надішліть звіт Яні — вона подивиться.
          </Text>
        </Banner>
      );
  }
};
