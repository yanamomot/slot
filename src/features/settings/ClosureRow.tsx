import { useState } from 'react';
import type { TextLayoutEvent } from 'react-native';

import { useTheme } from '@/theme/theme';
import { hasBrokenWord } from '@/ui/brokenWord';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';

export type ClosureRowProps = {
  /** "УЗІ · 22–26 грудня" */
  line: string;
  onReopen: () => void;
};

/** A closure not over yet, with "Відкрити знову" beside it (11.1). When a word of the line would break
 * beside the button (a large phone font), the button moves under the line, as in `NameRow`. */
export const ClosureRow = ({ line, onReopen }: ClosureRowProps) => {
  const { space } = useTheme();
  // Remembered per line, so the row does not flip back and forth once it has stacked.
  const [stackedLine, setStackedLine] = useState<string | null>(null);
  const stacked = stackedLine === line;
  const onTextLayout = (event: TextLayoutEvent) => {
    if (!stacked && hasBrokenWord(event)) setStackedLine(line);
  };

  return (
    <Card
      style={[
        { gap: space.md, paddingVertical: space.xs, paddingHorizontal: space.lg },
        stacked
          ? { alignItems: 'flex-start', paddingVertical: space.md }
          : { flexDirection: 'row', alignItems: 'center' },
      ]}
    >
      <Text style={stacked ? undefined : { flex: 1 }} onTextLayout={onTextLayout}>
        {line}
      </Text>
      <Button label="Відкрити знову" accessibilityLabel={`Відкрити знову: ${line}`} variant="soft" onPress={onReopen} />
    </Card>
  );
};
