package com.yanamomot.slot.inputfilter

import android.text.InputFilter
import android.text.Spanned
import android.widget.EditText
import com.facebook.react.bridge.ReactContext
import com.facebook.react.uimanager.UIManagerHelper
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NoInputException : CodedException("ERR_NO_INPUT", "No text input with this tag", null)

private class AllowedCharacters(private val allowed: String) : InputFilter {
  override fun filter(source: CharSequence, start: Int, end: Int, dest: Spanned, dstart: Int, dend: Int): CharSequence? =
    TypedCharacters.keep(source, start, end, allowed)
}

/**
 * Stops a key the field does not take (a dash or a dot on the phone keypad) before it is drawn: a
 * controlled TextInput would show it and only then drop it on the next render.
 */
class InputFilterModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InputFilter")

    AsyncFunction("allowOnly") { viewTag: Int, allowed: String ->
      val context = appContext.reactContext as? ReactContext ?: throw NoInputException()
      val input = UIManagerHelper.getUIManagerForReactTag(context, viewTag)?.resolveView(viewTag) as? EditText
        ?: throw NoInputException()
      // React Native's maxLength keeps every filter but its own LengthFilter, so this one stays. Its
      // setMaxLength fails when other filters stand without a LengthFilter, so the field gets one here
      // (with no limit) and keeps it: a filtered field always has a maxLength from JavaScript.
      val others = input.filters.filterNot { it is AllowedCharacters }
      val length = if (others.any { it is InputFilter.LengthFilter }) emptyList() else listOf(InputFilter.LengthFilter(Int.MAX_VALUE))
      input.filters = (others + length + AllowedCharacters(allowed)).toTypedArray()
    }.runOnQueue(Queues.MAIN)
  }
}
