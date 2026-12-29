# Banner

Default for new code: **Banner** (`src/ui/Banner.tsx`). UI kit: `/dev/ui-kit`,
section "Banner".

## Use

```tsx
<Banner tone="call">
  <Text weight="bold" color="primaryText">Зараз на лінії · 01:24</Text>
  <Text color="primaryText">Номер узято з поточного дзвінка</Text>
</Banner>
<Banner tone="warning">
  <Text color="warningText"><Text weight="bold" color="warningText">Уже є запис на сьогодні</Text>: …</Text>
</Banner>
```

## Blocks

| Block                | Path                                 | API that matters                                                                                                                                                                                                                                                                                                                                                                                                                                       | Role                                                                                                             |
| -------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Banner               | `src/ui/Banner.tsx`                  | `tone`: `call` (green dot) · `repeat` (circular arrow) · `saved` (cloud with a check) · `warning` (triangle) · `danger` (red, triangle) · `info` (soft teal, no icon); `icon`: a lucide icon in place of the tone's own; children = text lines; `action`: a button under the text, across the banner; `live` (default `true`, a polite live region): `false` when the screen says the text itself with `useAnnounceInFront`, so TalkBack hears it once | a tinted block at the top of a step                                                                              |
| ClockNotice          | `src/features/clock/ClockNotice.tsx` | no props; draws nothing while the clock is right                                                                                                                                                                                                                                                                                                                                                                                                       | the warning about a wrong phone clock with a button to Android's date settings, above the sync banner of the day |
| SyncLine, SyncNotice | `src/features/sync/SyncNotice.tsx`   | `state`: a `SyncState`; `onSignIn`                                                                                                                                                                                                                                                                                                                                                                                                                     | the cloud's state under the day's title and as a banner under the day's header (13.5–13.8)                       |

## Usage rules

| Role                                                                          | Rule                                                                                                           |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| where a number came from                                                      | `call`, at the top of step 1                                                                                   |
| the person came from search ("Повторний запис")                               | `repeat`, at the top of step 1 (8.2)                                                                           |
| something to check before going on (repeat, overlap, time gone)               | `warning`, above what it is about                                                                              |
| everything is in the cloud (12.1)                                             | `saved`                                                                                                        |
| what a change will touch ("Зміни з’являться в усіх записах цієї людини.")     | `info`, under the fields                                                                                       |
| no internet for the first sign-in (13.2)                                      | `warning` with `icon={Cloud}`, under the text of the sign-in screen                                            |
| something that stops the way on: an account without access (13.3)             | `danger` with `icon={Lock}`, same place                                                                        |
| the cloud is behind the phone (13.5–13.8)                                     | `SyncNotice`, not a hand-made Banner: it picks tone, icon, text and button from the state                      |
| a way out of the notice ("Увійти через Google", "Прибрати записи з телефона") | `action` with a large `Button`, `danger` on a danger banner                                                    |
| a state Yana gets a report about by itself (`sendSyncReport`)                 | no button: a caption line `REPORTED` ("Яна отримає звіт про це автоматично."), or the sentence inside the text |

## Don't

- A `Card` tinted by hand for a notice; a toast for something she must read
  before going on.
