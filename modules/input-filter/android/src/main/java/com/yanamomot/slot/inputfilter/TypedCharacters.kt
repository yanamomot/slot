package com.yanamomot.slot.inputfilter

/** Which typed characters a field takes; apart from Android, so a JVM test checks it. */
internal object TypedCharacters {
  /**
   * What the edit of source[start, end) becomes: "" drops a typed character the field does not take,
   * null keeps the edit as it is. Only one character at a time is judged, as a key gives it: a paste and
   * a value the app sets keep their text (JavaScript tidies those), so the app never disagrees with the
   * field about what it holds.
   */
  fun keep(source: CharSequence, start: Int, end: Int, allowed: String): CharSequence? =
    if (end - start == 1 && source[start] !in allowed) "" else null
}
