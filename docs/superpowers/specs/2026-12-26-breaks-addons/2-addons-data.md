# 2. Add-ons: data and sync

## Catalogue

New table `service_addons`, cloud and phone, with the usual sync fields:

| Column         | Rule                                                     |
| -------------- | -------------------------------------------------------- |
| `id`           | uuid, made on the phone                                  |
| `service_id`   | references `services` (deferrable, as other references)  |
| `name`         | not empty                                                |
| `duration_min` | null, or > 0: minutes added to the procedure             |
| `price_kop`    | null, or >= 0: price added to the procedure              |
| `hidden`       | as on services: kept for old visits, not offered          |

- Order: insertion order (`ORDER BY rowid`), as services are listed now.
- RLS and grants as on `services` (read and write for listed users, nothing for `anon`).
- It joins `TABLES` (`src/data/db/repository.ts`), so push and pull carry it like other reference tables. Retention never deletes it, except deletion traces older than 30 days, as for services.
- Removing an add-on: hidden if any visit has it, otherwise deleted, the same rule services follow now (builder: reuse that code path).

## Snapshot on the visit

- `appointments.addons`: cloud `jsonb not null default '[]'` with `check (jsonb_typeof(addons) = 'array')`; phone `TEXT NOT NULL DEFAULT '[]'`.
- Each item: `{ "id": <add-on id>, "name": text, "minutes": int | null, "priceKop": int | null }`, in the order picked.
- `duration_min` and `price_kop` stay the totals: the service's own value plus the items'. The base is total minus the items, so changing add-ons later never needs the service's current price.
- Every place that writes `duration_min` or `price_kop` from the service alone must add the visit's add-ons: `withLengthForBooked` (`src/features/settings/service.ts`) and `movedVisit` (`src/data/visit.ts`) today. Otherwise totals stop matching the snapshot.
- Parsing at the boundary: one function turns the stored text into a typed list and throws on anything else (no casts); it is used by the repository and by pull.
- An old app version that does not know the column pushes visits without it and gets the default `[]`; the column is added in the cloud before the update ships (part 4).

## Types

- `ServiceAddon` in `src/data/types.ts`; `Appointment` gets `addons: readonly AddonPick[]`.
- `Booking` (`src/data/store.tsx`) and the booking draft carry the picked add-on ids per picked service.
