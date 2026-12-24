# Search

The search tab (`src/app/(tabs)/search.tsx`, 8.1, 8.3). The matching lives in
`src/features/search/search.ts`, a person's card in `SearchResultCard.tsx`
next to it.

## Order on the screen

1. A white header with the title «Пошук» and `SearchField` (focused on open).
2. Nothing until there is something to look for: a letter, or
   `SEARCH_MIN_DIGITS` digits.
3. «Знайдено N пацієнтів» (`countPatients`), then a `Card` per person: name,
   number, `ButtonRow` «Подзвонити» `soft` + «Записати» `primary`, the visits.
4. No one found: «Нікого не знайдено», its line and «Записати нового пацієнта».

## Rules

- A name matches when each typed word starts a word of it, in any case and
  with any apostrophe; a surname match comes first.
- A number matches by any part, written as she writes it ("063…");
  "+380…" is read the same.
- Under a person: every visit to come and the latest `SEARCH_PAST_VISITS`
  past ones, the latest first; over ones grey, cancelled ones struck through
  with «скасовано». Every row opens the visit card.
- «Записати» opens step 1 with the person and the `repeat` banner; «Записати
  нового пацієнта» opens it with what was typed, as the number or the name.
