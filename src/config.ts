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

/** How long the "Відмінити" toast stays after a move or a cancel (at least 10 s, specification). */
export const UNDO_TOAST_SEC = 10;

/** Lines a procedure name may take in a two-column grid before the grid goes to one column (2.3, 5.2). */
export const SERVICE_NAME_MAX_LINES = 2;

/** Digits a number must have before search looks for it: fewer would match half the patients (8.1). */
export const SEARCH_MIN_DIGITS = 3;

/** Past visits shown under a person found by search, the latest first; every visit to come is shown (8.1). */
export const SEARCH_PAST_VISITS = 3;
