# Tasks 4–5: room hours, breaks and copying

### Task 4: Room draft with breaks per day, copying

**Files:** Modify `src/features/settings/room.ts`, `src/config.ts` (`NEW_ROOM_BREAK` stays the default length source), `src/features/settings/hoursText.ts`; Test `src/features/settings/__tests__/room.test.ts`, `hoursText.test.ts`.

**Produces:** `RoomDraft.breaks: Readonly<Partial<Record<Weekday, readonly DayHours[]>>>` replacing `dailyBreak`. Functions in `room.ts`:
- `addBreak(draft: RoomDraft, day: Weekday): RoomDraft`: a break of `NEW_ROOM_BREAK`'s length in the first gap of the day that fits it; unchanged draft if none fits.
- `removeBreak(draft: RoomDraft, day: Weekday, index: number): RoomDraft`.
- `setDayOff(draft, day)`: removes the day's hours and breaks.
- `copyDay(draft: RoomDraft, from: Weekday, to: readonly Weekday[], what: { hours: boolean; breaks: boolean }): RoomDraft`: each target is replaced (hours and/or breaks); breaks are not copied to a target that ends up a day off.
- `dayValid(draft, day): boolean`: hours ordered, every break ordered, inside the hours, breaks not overlapping. `hoursValid` becomes every day valid.
- `roomDraftOf`, `newRoomDraft` (default break on each default working day), `hoursChanged`, and the draft-to-`ClinicState` save produce and read rows per weekday.

- [ ] Tests: `copyDay` with two breaks gives two on each target; replaces, not merges; `copied breaks outside the day's hours make it invalid`; breaks-only copy to a day off leaves it off; `addBreak` picks the first gap and refuses a full day; overlapping breaks are invalid; `hoursText` lists a day's breaks.
- [ ] Run: fail. Implement. Run: pass.
- [ ] Commit.

### Task 5: "Години роботи" screen

**Files:** Modify `src/app/clinic/room/hours.tsx`, `src/app/clinic/room/[id].tsx` (summary); Create `src/features/settings/DayBreaks.tsx` (breaks under one day), `src/features/settings/CopyDaySheet.tsx`; Modify `src/app/dev/ui-kit.tsx` (cards for both).

**Consumes:** Task 4 functions; `TimeBox`, `TimeSheet`, `Card`, `Button`, `BottomBar`, the existing sheet component used by `TimeSheet`.

- [ ] Build `DayBreaks`: rows "з … до …" (each edits through `TimeSheet`, each removable with a hit area of at least `size.control`), then "+ Перерва"; invalid rows use the same invalid style as hours.
- [ ] Build `CopyDaySheet`: title with the day's name, weekday ticks (days that cannot take the copy are disabled), ticks for hours and "Перерви (N)", a primary button disabled until a day is ticked.
- [ ] Wire both into `hours.tsx`: the copy action on each working day's row; the existing "+ Години" also copies the previous working day's breaks.
- [ ] Screenshots on the emulator: hours with two breaks on one day, the copy sheet open, an invalid day; light and dark theme, also with the largest font scale. Show Yana; apply her texts and look. Wait for her OK.
- [ ] Typecheck, lint, test, Maestro; commit.
