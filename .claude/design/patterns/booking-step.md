# Booking step

The screens under `src/app/book/[day]/` (2.2–2.6, 4.1–4.3). The draft lives in
`BookingDraftProvider` (`src/features/booking/draft.tsx`), the moves between
steps in `src/features/booking/flow.ts`.

## Order on a step

1. `ScreenHeader`: a question as the title ("Коли гастроскопія?"), "Крок N з 3 · …"
   as the subtitle.
2. A `ToastScrollView` (`design/ui/toast.md`) with padding `lg`, top
   padding and gap `md` (keys of `space`); `StepProgress` is the first
   thing in it.
3. `Banner`s: where the number came from, a possible repeat or overlap.
4. The content in `Card`s.
5. One main `Button` `large` in a `BottomBar`, outside the scroll,
   disabled until the step is complete with a `DisabledReason` above it
   ("Виберіть час"), and hidden on a full or closed day (4.3); with no bar
   the scroll's bottom padding is `useBottomSpace()`. Only the button that saves carries the `Check` icon; "Далі — …"
   has none (prototype 2.3–2.5).

## Rules

- A time is never picked or booked for her on a day other than the one shown.
- A picked time that passed or was taken since is not saved: the step says so
  and nothing is chosen until she picks again (`features/booking/pick.ts`).
- Texts never need the patient's gender or a case of a service name: "вже має
  запис", "після першої послуги" (data has neither).
- "Записати ще когось" keeps the number and asks who it is (3.3 list).
- "Записано!" (`done.tsx`) puts the phrase to say right under its title. It
  leaves the group with `dismissTo`; the hardware back does the same.
- Free times are a grid of `TimeChip`s in rows of 3 (`layout.md`, Grid).
- The time step is shared by booking (`book/[day]/time.tsx`) and moving a visit
  (`visit/[id]/time.tsx`). Under the banners, in order: `WeekStrip`
  (`design/ui/day-picker.md`, `pastDisabled`), then from
  `src/features/booking/` `SuggestionCard` (the time offered first),
  `FreeTimes` or `NoFreeTimeCard`, and «Інший час вручну…» as a `soft`
  `Button` with `alignSelf: 'flex-start'`, which opens `ManualTimeScreen`
  with a typed `TimeInput`. `StaleTimeBanner` (`message`) says why a picked
  time cannot stay. A new time step reuses them, not copies.
