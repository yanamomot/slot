// Business rules and technical numbers of the app, in one place (the specification forbids
// literal numbers in code). Design numbers live in src/theme/tokens.ts.

/** The clinic's time zone: every date and time on screen is shown in it. */
export const CLINIC_TIME_ZONE = 'Europe/Kyiv';

/** How far "Найближче вільне" looks ahead. The rule has no limit while the room works; this bound
 * only stops the search when a room's every day is booked out, which a year never is in practice. */
export const NEAREST_FREE_SEARCH_DAYS = 366;

/** Step of the minute wheels: "Інший час вручну" (4.2) and the length of a procedure in settings. */
export const WHEEL_STEP_MIN = 5;

/** Steps of a booking: who, which procedures, when (2.2–2.4). */
export const BOOKING_STEPS = 3;

/** Steps of a move: which procedure, when (5.2, 5.3). */
export const MOVE_STEPS = 2;

/** How long the "Відмінити" toast stays after a move or a cancel (at least 10 s, specification);
 * longer when Android's "Time to take action" asks for it. */
export const UNDO_TOAST_SEC = 10;

/** Lines a procedure name may take in a two-column grid before the grid goes to one column (2.3, 5.2). */
export const SERVICE_NAME_MAX_LINES = 2;

/** A room's hours on «Послуги й кабінети» stay beside «+ послуга» for at most this many lines; longer,
 * «+ послуга» moves under them, so a large phone font does not squeeze the hours into a narrow column. */
export const ROOM_HOURS_MAX_LINES_BESIDE = 2;

/** Digits a number must have before search looks for it: fewer would match half the patients (8.1). */
export const SEARCH_MIN_DIGITS = 3;

/** Past visits shown under a person found by search, the latest first; every visit to come is shown (8.1). */
export const SEARCH_PAST_VISITS = 3;

/** The length a new procedure starts with on the wheel (9.2). */
export const NEW_SERVICE_DURATION_MIN = 30;

/** The longest procedure the duration wheel offers, in hours (9.2). */
export const SERVICE_MAX_HOURS = 4;

/** The most digits a price takes, up to 999 999 ₴: in kopecks it stays inside the cloud's integer
 * column, so a slip of the finger cannot make a row the cloud refuses on every sync. */
export const PRICE_MAX_DIGITS = 6;

/** The most digits an add-on's minutes take (up to 999), for the same reason as the price. */
export const ADDON_MINUTES_MAX_DIGITS = 3;

/** The hours a new room starts with (10.1, 10.2): Monday to Friday, with a daily break. */
export const NEW_ROOM_HOURS = { start: '09:00', end: '15:00' } as const;
export const NEW_ROOM_BREAK = { start: '12:00', end: '12:30' } as const;

/** The part of a day "Закрити день або час" starts with (11.1). */
export const NEW_CLOSURE_TIME = { start: '12:00', end: '13:00' } as const;

/** Visits listed in the sheet that asks before closing time or changing hours (10.5, 11.3); the rest are
 * counted, so the actions stay on screen. The next screen (10.6, 11.4) lists every one of them. */
export const AFFECTED_VISITS_SHOWN = 4;

/** How long a navigation tap keeps the screen's other navigation taps locked when the screen stays in
 * front (a navigate that only updates it). A screen that is covered or left stays locked until it is
 * in front again. */
export const NAVIGATION_LOCK_MS = 800;

/** The local database key: 32 random bytes, the 256-bit key SQLCipher uses as is. */
export const DATABASE_KEY_BYTES = 32;

/** "Уже N рази не прийшов" on step 1 (7.2) shows from this many visits the person missed. */
export const NO_SHOW_WARNING_FROM = 2;

/** Rows sent to the cloud in one request; a bigger queue goes in several. */
export const SYNC_BATCH_ROWS = 500;

/** Versions a pull reads again below the last one it got: the cloud's transactions may become visible
 * out of the order of their versions, and a row that came late must not be missed (specification). */
export const SYNC_PULL_OVERLAP = 50;

/** How long after a change the app waits before it syncs, so a burst of changes goes in one sync. */
export const SYNC_AFTER_CHANGE_MS = 1000;

/** Pauses before each new try when the cloud cannot be reached, growing; after the last one the app
 * waits for the next change, start, return to the app or network (specification: limited retries). */
export const SYNC_RETRY_DELAYS_MS = [5_000, 30_000, 120_000, 600_000] as const;

/** Traces of deleted rows (deleted = true) are kept this long, on the server and on the phone, so every
 * phone that syncs in time learns of the deletion (specification: data rules). */
export const RETENTION_TRACE_DAYS = 30;

/** A cleanup of the phone's database runs at most once in this time, on start or on a return to the app. */
export const RETENTION_CLEANUP_EVERY_MS = 24 * 60 * 60 * 1000;

/** A phone that has not synced for this long reads all of the cloud again: the cloud keeps the traces of
 * deleted rows only 30 days, so later deletions would be missed (specification: data rules). */
export const SYNC_FULL_RELOAD_AFTER_MS = RETENTION_TRACE_DAYS * 24 * 60 * 60 * 1000;

/** A full reload that holds the phone's writes longer than this shows its progress (13.4); a shorter one
 * passes unseen. */
export const FULL_RELOAD_SCREEN_AFTER_MS = 1500;

/** After this long without reaching the cloud, Yana gets the report by itself and the banner says so (K2: a day). */
export const SYNC_STUCK_REPORT_MS = 24 * 60 * 60 * 1000;

/** "Останні дзвінки" read the phone's call log this far back (specification: row 3). */
export const CALL_LOG_DAYS = 7;

/** While a call is on the line the app checks this often whether it has ended, so the banner goes. */
export const CALL_END_CHECK_MS = 3_000;

/** Android stops showing the caller ID question once she has turned it down with "don't ask again", and
 * gives no way to tell. After this many refusals a further one opens the phone's list of default apps,
 * where caller ID can be switched on by hand. */
export const CALLER_ID_REFUSALS_BEFORE_SETTINGS = 2;

/** New APKs and their version.json live in this private bucket of Supabase Storage (specification:
 * updates); the file names are the release's own, version.json names its APK. */
export const RELEASES_BUCKET = 'releases';
export const RELEASE_MANIFEST = 'version.json';

/** A signed link to a release file works this long: enough to start the download, short enough that a
 * leaked link soon stops working. */
export const RELEASE_LINK_SECONDS = 10 * 60;
/** How long after a check for a new version a return to the app asks again. */
export const RELEASE_CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

/** A request to the cloud (records, sign-in, files) that has not finished in this long is given up, so a
 * stalled connection fails like no internet and the sync tries again: React Native sets no limit. */
export const NETWORK_TIMEOUT_MS = 30_000;

/** The on-phone error log keeps this many of the last events for the report to Yana (docs: code). */
export const ERROR_LOG_LIMIT = 200;

/** The phone's clock is "obviously wrong" once it differs from the server's time by more than this: far
 * beyond what a request takes or an unset clock drifts, and enough to put "now" at another visit. */
export const CLOCK_WRONG_AFTER_MS = 10 * 60 * 1000;

/** The phone's clock moved this much more or less than the time that passed: it was set by hand (or the
 * phone slept), so the server's time measured before no longer tells how wrong the clock is. */
export const CLOCK_SET_AFTER_MS = 60 * 1000;
