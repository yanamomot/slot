# Layout

One phone width; the prototype frame is 390 × 844.

## Frame

- Bottom tabs in `src/app/(tabs)/_layout.tsx`: Календар · Пошук ·
  Налаштування, in this order. Bar on `surface` with a 1 px top `border`;
  items `size.tabBar` high (higher only when a very large font needs it, `tabItemHeight`), icon `size.icon` over a `caption` label 4 apart;
  active tab `primaryText` and bold, the others `textMuted` semibold. A
  label that would not fit with a large system font shrinks to fit
  (`adjustsFontSizeToFit`) instead of being cut. The system gesture inset
  is added under the bar.
- Screens outside the tabs (booking steps, a visit, settings, the UI kit)
  are pushed on
  the root stack in `src/app/_layout.tsx` and hide the tabs.

## Screen

- Content padding `space.lg` on all sides; the top adds the status bar
  inset (`useSafeAreaInsets`).

## Long text

The clinic's phone may use a large system font, and names and services are
long. Nothing is cut, shrunk or broken inside a word.

- Names and service names have no `numberOfLines`; they wrap by words.
- A non-breaking space (`NBSP` in `src/format/text.ts`) keeps a number with
  its unit, a day with its month, "о"/"об" with the time (`formatAt`) and a
  one-letter word ("у", "а") with the next one: `formatMinutes`,
  `formatDuration`, `DAY_MONTH` in `src/format/date.ts`. Parts of a line are joined with `joinWithDots`
  (`src/format/text.ts`), which keeps the dot with the word before it.
- A count is `counted(n, forms)` or a `count*` helper (`src/format/plural.ts`), never
  `{n} {pluralUk(n, …)}`: a test (`countsInScreens.test.ts`) finds a hand-made one.
- A procedure chip sits on its own row (`design/ui/chip.md`); on "Записано!"
  it follows the time and wraps under it.
- A name with an action is a `NameRow`: the action goes under the name when
  a word would break (`design/ui/name-row.md`).
- Two buttons are a `ButtonRow`: they stack when a label does not fit.
- A short text with a button beside it (the week's dates, a room in 9.1) is a
  wrapping row: the text keeps `flexBasis: 'auto'`, so the button goes under it
  when both do not fit. A longer line (a closure in 11.1) stacks only when a
  word would break, as `NameRow` does (`ClosureRow`), through
  `useStacked` (`src/hooks/useStacked.ts`). A long note under a
  button gets a line of its own (the day header).
- Check every screen at `font_scale 1.3` and the UI kit section "Long text".
  Known limit: one word wider than the whole card line at 1.3
  ("Костянтинопольська") still breaks; shrinking the font was ruled out.

## Grid

Rows of equal cells (service cards, free times) use `Grid` (`ui/grid.md`): each cell is a borderless
`<View style={{ flex: 1 }}>` with the bordered block inside (`flexGrow: 1`),
and a short last row is filled with empty cells. A border is not part of the
flex basis in Yoga, so bordered blocks with `flex: 1` come out uneven.
