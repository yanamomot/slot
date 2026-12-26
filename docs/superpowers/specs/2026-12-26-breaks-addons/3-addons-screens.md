# 3. Add-ons: screens

All new labels below are placeholders; Yana approves the final texts (part 4).

## Settings: a service (`src/app/clinic/service/[id].tsx`)

- Below the service's own fields: a list of its add-ons, each showing name, "+N хв" and "+N грн" when set, and "+ Доповнення".
- An add-on opens its own small form (name, minutes, price; minutes and price may stay empty) with save and remove. Saved with the service, as the service screen saves now.

## Booking, step 2 (`src/app/book/[day]/services.tsx`, `ServicePicker`, `ServiceOption`)

- When a procedure is picked, its visible add-ons appear right under it as tick rows. Unpicking the procedure drops its ticks.
- The procedure's card shows the total length and price with the ticked add-ons.
- Step 3 searches free time with the total length; `picks` stay per service.

## After booking

- "Записано!" (`done.tsx`), the visit card (`src/app/visit/[id]/index.tsx`), the day list row and the reminder row show the procedure as "Гастроскопія + біопсія, наркоз" with the total length and price. Long names wrap, as service names do now (`SERVICE_NAME_MAX_LINES`).

## Changing add-ons on a visit

- The visit card gets an action to change add-ons (label to be approved) on every visit that is not cancelled, including one marked "came" and one on a past day: a biopsy or sedation is often decided during the procedure. It does not use `canChange` (`src/data/visit.ts`), which blocks moves and cancels. It opens the add-on ticks of the visit's procedure; add-ons hidden since stay ticked if the visit has them. (Yana, 26.12.)
- On save, length and price are recomputed from the visit's base plus the new ticks.
- A visit marked "came" or on a past day is saved at once, without a fit check: it records what was done.
- A future visit whose new length still fits at the same time (no overlap with visits, breaks, closures or the end of the day) is saved at once.
- A future visit that no longer fits: the app says so and offers two actions, move (the move flow with the new length) or save anyway, overlapping as "Записати все одно" allows now. Texts to be approved. (Yana, 26.12.)
- Changing the procedure in a move (5.2) clears the add-ons, because they belong to the old procedure; the new procedure's add-ons can be ticked on the same step.
