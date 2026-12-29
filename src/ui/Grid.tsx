import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';
import type { space as spaceScale } from '@/theme/tokens';

export type GridProps<T> = {
  items: readonly T[];
  columns: number;
  keyOf: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** The gap between cells and between rows. */
  gap: keyof typeof spaceScale;
  /** Shown under a row across its whole width: what belongs to one of its items (a service's add-ons). */
  renderAfterRow?: (row: readonly T[]) => ReactNode;
};

/**
 * Rows of equal cells: service cards (2.3, 5.2) and free times (2.4, 5.3). Each cell is a borderless
 * flex: 1 view, because Yoga leaves a border out of the flex basis, and a short last row is filled
 * with empty cells so its items keep the width of one column. The item inside uses flexGrow: 1.
 */
export const Grid = <T,>({ items, columns, keyOf, renderItem, gap, renderAfterRow }: GridProps<T>) => {
  const { space } = useTheme();
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }
  return (
    <View style={{ gap: space[gap] }}>
      {rows.map((row) => (
        <Fragment key={row.map(keyOf).join()}>
          <View style={{ flexDirection: 'row', gap: space[gap] }}>
            {row.map((item) => (
              <View key={keyOf(item)} style={{ flex: 1 }}>
                {renderItem(item)}
              </View>
            ))}
            {Array.from({ length: columns - row.length }, (_, cell) => (
              <View key={`empty-${cell}`} style={{ flex: 1 }} />
            ))}
          </View>
          {renderAfterRow?.(row)}
        </Fragment>
      ))}
    </View>
  );
};
