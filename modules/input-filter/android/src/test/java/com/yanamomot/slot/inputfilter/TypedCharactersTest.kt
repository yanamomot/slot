package com.yanamomot.slot.inputfilter

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TypedCharactersTest {
  private val phone = "0123456789+"

  @Test
  fun keepsATypedDigit() {
    assertNull(TypedCharacters.keep("7", 0, 1, phone))
  }

  @Test
  fun dropsATypedDashDotOrSpace() {
    for (key in listOf("-", ".", " ", ",")) assertEquals("", TypedCharacters.keep(key, 0, 1, phone))
  }

  @Test
  fun judgesOnlyTheTypedPartOfTheSource() {
    assertEquals("", TypedCharacters.keep("09-", 2, 3, phone))
    assertNull(TypedCharacters.keep("09-", 1, 2, phone))
  }

  @Test
  fun keepsAPasteOrAValueTheAppSets() {
    assertNull(TypedCharacters.keep("099 000 00 13", 0, 13, phone))
  }

  @Test
  fun keepsADeletion() {
    assertNull(TypedCharacters.keep("", 0, 0, phone))
  }
}
