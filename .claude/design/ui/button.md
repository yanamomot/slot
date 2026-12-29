# Button

Default for new code: **Button** (`src/ui/Button.tsx`); icon only:
**IconButton**; two or more side by side: **ButtonRow**; the actions fixed under
a screen's scroll: **BottomBar**. UI kit: `/dev/ui-kit`, sections "Button",
"ButtonRow", "IconButton".

## Use

```tsx
<Button label="Записати" icon={Plus} size="large" onPress={onBook} />
<ButtonRow>
  <Button label="Подзвонити" icon={Phone} variant="soft" onPress={onCall} />
  <Button label="Записати знову" onPress={onRebook} />
</ButtonRow>
<IconButton icon={Phone} accessibilityLabel={`Подзвонити: ${name}`} onPress={onCall} />
```

## Blocks

| Block          | Path                        | API that matters                                                                                                                                                                                                                                                                                                             | Role                                                                                               |
| -------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Button         | `src/ui/Button.tsx`         | `variant`: `primary` · `picked` · `soft` · `secondary` · `outline` · `primaryOutline` · `muted` · `danger` (filled red) · `dangerOutline` · `dangerSoft` · `inverse` · `onInverse` · `dashed`; `size`: `regular` 52 · `large` 60; `icon`; `disabled` with `disabledOn`: `bg` · `surface`; `checked`; `style` for layout only | every text button                                                                                  |
| ButtonRow      | `src/ui/ButtonRow.tsx`      | children                                                                                                                                                                                                                                                                                                                     | two or more buttons in one row; a button whose label does not fit wraps to its own full-width line |
| BottomBar      | `src/ui/BottomBar.tsx`      | children; `gap`: `sm` (default) · `md` (two `large` buttons, `done.tsx`, `manual.tsx`)                                                                                                                                                                                                                                       | the bar under a screen's `ScrollView`, outside it, clear of the system bar                         |
| DisabledReason | `src/ui/DisabledReason.tsx` | `reason`; `live` (default `true`): `false` when the screen announces the reason itself                                                                                                                                                                                                                                       | one line above a grey bottom button that says what is missing                                      |
| IconButton     | `src/ui/IconButton.tsx`     | `variant`: `soft` (round call, drawn 44) · `plain` (header back) · `muted` (month arrows); `accessibilityLabel` required                                                                                                                                                                                                     | a button with no text                                                                              |

## Usage rules

| Role                                         | Rule                                                                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| main action of a screen or sheet             | `primary`, `size="large"`                                                                                                                          |
| buttons inside a card                        | `regular`; the pair goes in `ButtonRow`, main one `primary`, the other `soft` or `outline`                                                         |
| "Ні, …" under a sharp action in a sheet      | `outline` `large` (6.1, 9.7, 10.5, 11.3, 12.2)                                                                                                     |
| "Повернутись" in a sheet                     | `muted` (7.7, 9.4)                                                                                                                                 |
| a second action that still changes something | `primaryOutline` `large`: "Перенести" (5.1), "Увійти через Google" (1.1), "І для записаних" (9.4)                                                  |
| add an item at the end of a list             | `dashed`: "Новий кабінет" (9.1, 9.2)                                                                                                               |
| destructive                                  | `dangerSoft` on the screen ("Скасувати запис", "Приховати послугу", "Вийти з акаунта"); it opens a `BottomSheet` whose confirm is `danger` `large` |
| a negative answer that is not the main one   | `dangerOutline`: "Не прийшов" in "Пацієнт прийшов?" (7.7)                                                                                          |
| one of a few options (theme)                 | `picked` with `Check`, `outline` otherwise; `checked` makes it a radio button for TalkBack, the options in a `radiogroup` (12.1)                   |
| "Не прийшов" once marked                     | `dangerSoft`; "Прийшов" once marked is `primary` (5.1)                                                                                             |
| on the dark toast                            | `inverse`, nowhere else (`UndoToast`)                                                                                                              |
| on a dark one-time hint                      | `onInverse`: "Зрозуміло" (`Hint`)                                                                                                                  |
| touch area                                   | 52 everywhere: IconButton drawn at 44 adds `hitSlop`                                                                                               |

## Don't

- A `Pressable` styled as a button, or a fixed width on a button.
- Two buttons in a plain `flexDirection: 'row'` with `flex: 1`: a long label
  breaks inside a word at a large font. Use `ButtonRow`.
